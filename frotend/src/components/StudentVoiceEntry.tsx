import { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Play, Pause, RotateCcw, Check, AlertCircle, Phone, Users } from 'lucide-react';
import { clsx } from 'clsx';
import Fuse from 'fuse.js';

interface ClassData {
    _id: string;
    className: string;
}

interface StudentVoiceEntryProps {
    onDataUpdate: (data: { name: string; phoneNumber: string; classId?: string }[]) => void;
    classes: ClassData[];
}

interface TranscriptEntry {
    name: string;
    phoneNumber: string;
    className?: string;
    classId?: string;
    status: 'valid' | 'invalid-phone';
    raw: string;
}

const StudentVoiceEntry = ({ onDataUpdate, classes }: StudentVoiceEntryProps) => {
    const [isListening, setIsListening] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [entries, setEntries] = useState<TranscriptEntry[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [supported, setSupported] = useState(true);
    const [debugInfo, setDebugInfo] = useState(''); // For debugging

    const recognitionRef = useRef<any>(null);
    const classFuseRef = useRef<Fuse<ClassData> | null>(null);

    // Initialize Fuse for class matching
    useEffect(() => {
        if (classes && classes.length > 0) {
            classFuseRef.current = new Fuse(classes, {
                keys: ['className'],
                threshold: 0.4,
                includeScore: true
            });
        }
    }, [classes]);

    useEffect(() => {
        // Check for Web Speech API support
        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (!SpeechRecognition) {
            setSupported(false);
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-IN';

        recognition.onresult = (event: any) => {
            let finalTranscript = '';
            let interimTranscript = '';

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const result = event.results[i];
                if (result.isFinal) {
                    finalTranscript += result[0].transcript;
                } else {
                    interimTranscript += result[0].transcript;
                }
            }

            if (finalTranscript) {
                console.log('Final transcript:', finalTranscript);
                setDebugInfo(`Raw: "${finalTranscript}"`);
                processTranscript(finalTranscript);
            }
            setTranscript(interimTranscript);
        };

        recognition.onerror = (event: any) => {
            console.error('Speech recognition error:', event.error);
            if (event.error === 'not-allowed') {
                setError('Microphone access denied. Please allow microphone access.');
            } else if (event.error === 'no-speech') {
                // Ignore no-speech errors, just restart
            } else {
                setError(`Error: ${event.error}`);
            }
            setIsListening(false);
        };

        recognition.onend = () => {
            if (isListening && !isPaused) {
                try {
                    recognition.start();
                } catch (e) {
                    // Already started
                }
            }
        };

        recognitionRef.current = recognition;

        return () => {
            if (recognitionRef.current) {
                try {
                    recognitionRef.current.stop();
                } catch (e) { }
            }
        };
    }, [isListening, isPaused]);

    const processTranscript = (text: string) => {
        // Step 1: Normalize the text
        let cleanText = text.toLowerCase().trim();

        // Step 2: CRITICAL - Collapse spaced digits into continuous numbers
        // Speech recognition often outputs "9 8 7 6 5 4 3 2 1 0" instead of "9876543210"
        // This regex finds sequences of single digits separated by spaces and joins them
        cleanText = cleanText.replace(/(\d)\s+(?=\d)/g, '$1');

        // Also handle word-format numbers (one, two, three... to 1, 2, 3...)
        const wordToDigit: { [key: string]: string } = {
            'zero': '0', 'one': '1', 'two': '2', 'three': '3', 'four': '4',
            'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9',
            'to': '2', 'too': '2', 'for': '4', 'won': '1' // Common misheard words
        };

        Object.entries(wordToDigit).forEach(([word, digit]) => {
            cleanText = cleanText.replace(new RegExp(`\\b${word}\\b`, 'g'), digit);
        });

        // Collapse any remaining spaced digits after word conversion
        cleanText = cleanText.replace(/(\d)\s+(?=\d)/g, '$1');

        // Step 3: Remove filler words
        const fillers = ['number', 'is', 'mobile', 'phone', 'contact', 'add', 'student', 'name'];
        fillers.forEach(word => {
            cleanText = cleanText.replace(new RegExp(`\\b${word}\\b`, 'g'), ' ');
        });

        // Step 4: Clean up whitespace
        cleanText = cleanText.replace(/\s+/g, ' ').trim();

        console.log('Cleaned text:', cleanText);
        setDebugInfo(prev => prev + ` | Clean: "${cleanText}"`);

        // Step 5: Find 10-digit phone numbers
        const phoneRegex = /(\d{10})/g;
        const newEntries: TranscriptEntry[] = [];
        const seenNumbers = new Set(entries.map(e => e.phoneNumber));

        let match;
        while ((match = phoneRegex.exec(cleanText)) !== null) {
            const phone = match[1];
            if (seenNumbers.has(phone)) continue;

            const matchIndex = match.index;

            // Get text before the phone number (likely contains name and class)
            const textBefore = cleanText.substring(0, matchIndex).trim();
            // Get text after the phone number (might contain class if not before)
            const textAfter = cleanText.substring(matchIndex + 10).trim();

            // Combine and use whichever has content
            let candidateText = textBefore.length > 0 ? textBefore : textAfter;

            // Try to find class name
            let identifiedClassName: string | undefined;
            let identifiedClassId: string | undefined;
            let nameString = candidateText;

            if (classFuseRef.current && candidateText.length > 0) {
                // Split into words and try to find class
                const words = candidateText.split(/\s+/);

                // Try sliding window of 1-3 words
                outerLoop:
                for (let windowSize = 3; windowSize >= 1; windowSize--) {
                    for (let i = 0; i <= words.length - windowSize; i++) {
                        const phrase = words.slice(i, i + windowSize).join(' ');
                        const results = classFuseRef.current.search(phrase);

                        if (results.length > 0 && (results[0].score || 1) < 0.35) {
                            identifiedClassName = results[0].item.className;
                            identifiedClassId = results[0].item._id;
                            // Remove the matched phrase from nameString
                            nameString = candidateText.replace(new RegExp(`\\b${phrase}\\b`, 'i'), '').trim();
                            break outerLoop;
                        }
                    }
                }
            }

            // Clean up the name
            nameString = nameString
                .replace(/\b(class|grade|std|standard)\b/gi, '')
                .replace(/[^a-zA-Z\s]/g, '')
                .replace(/\s+/g, ' ')
                .trim();

            // Title case
            nameString = nameString.replace(/\b\w/g, c => c.toUpperCase());

            if (nameString.length >= 2) {
                newEntries.push({
                    name: nameString,
                    phoneNumber: phone,
                    className: identifiedClassName,
                    classId: identifiedClassId,
                    status: 'valid',
                    raw: text
                });
                seenNumbers.add(phone);

                // Speak confirmation
                const msg = identifiedClassName
                    ? `Added ${nameString} in ${identifiedClassName}`
                    : `Added ${nameString}`;
                speak(msg);
            }
        }

        if (newEntries.length > 0) {
            setEntries(prev => {
                const updated = [...prev, ...newEntries];

                // Notify parent
                const validData = updated.map(e => ({
                    name: e.name,
                    phoneNumber: e.phoneNumber,
                    classId: e.classId
                }));
                onDataUpdate(validData);

                return updated;
            });
        }
    };

    const speak = (text: string) => {
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel(); // Cancel any pending speech
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'en-IN';
            utterance.rate = 1.0;
            utterance.pitch = 1.0;
            window.speechSynthesis.speak(utterance);
        }
    };

    const startListening = () => {
        setError(null);
        setDebugInfo('');
        setIsListening(true);
        setIsPaused(false);
        try {
            recognitionRef.current?.start();
        } catch (e) {
            console.error('Start error:', e);
        }
    };

    const pauseListening = () => {
        setIsPaused(true);
        recognitionRef.current?.stop();
    };

    const resumeListening = () => {
        setIsPaused(false);
        try {
            recognitionRef.current?.start();
        } catch (e) { }
    };

    const stopListening = () => {
        setIsListening(false);
        setIsPaused(false);
        recognitionRef.current?.stop();
    };

    const clearEntries = () => {
        setEntries([]);
        setTranscript('');
        setDebugInfo('');
        onDataUpdate([]);
    };

    const removeEntry = (index: number) => {
        setEntries(prev => {
            const updated = prev.filter((_, i) => i !== index);
            const validData = updated.map(e => ({
                name: e.name,
                phoneNumber: e.phoneNumber,
                classId: e.classId
            }));
            onDataUpdate(validData);
            return updated;
        });
    };

    if (!supported) {
        return (
            <div className="p-8 text-center bg-warning/10 rounded-2xl border border-warning">
                <AlertCircle className="mx-auto text-warning mb-4" size={48} />
                <h3 className="text-lg font-bold text-neutral-text mb-2">Voice Entry Not Supported</h3>
                <p className="text-neutral-textSecondary">
                    Your browser doesn't support voice recognition. Please use Chrome or Edge.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Controls */}
            <div className="flex items-center justify-center gap-4">
                {!isListening ? (
                    <button
                        onClick={startListening}
                        className="btn-primary px-8 py-4 rounded-2xl flex items-center gap-3 text-lg shadow-lg hover:shadow-xl transition-all"
                    >
                        <Mic size={24} />
                        Start Recording
                    </button>
                ) : (
                    <>
                        {isPaused ? (
                            <button
                                onClick={resumeListening}
                                className="bg-success text-white px-6 py-3 rounded-xl flex items-center gap-2 font-bold shadow-md"
                            >
                                <Play size={20} />
                                Resume
                            </button>
                        ) : (
                            <button
                                onClick={pauseListening}
                                className="bg-warning text-white px-6 py-3 rounded-xl flex items-center gap-2 font-bold shadow-md"
                            >
                                <Pause size={20} />
                                Pause
                            </button>
                        )}
                        <button
                            onClick={stopListening}
                            className="bg-danger text-white px-6 py-3 rounded-xl flex items-center gap-2 font-bold shadow-md"
                        >
                            <MicOff size={20} />
                            Stop
                        </button>
                        <button
                            onClick={clearEntries}
                            className="btn-secondary px-6 py-3 rounded-xl flex items-center gap-2"
                        >
                            <RotateCcw size={20} />
                            Clear
                        </button>
                    </>
                )}
            </div>

            {/* Listening Indicator */}
            {isListening && !isPaused && (
                <div className="flex flex-col items-center justify-center gap-3">
                    <div className="flex items-center gap-3 text-primary">
                        <div className="relative">
                            <div className="w-4 h-4 bg-danger rounded-full animate-ping absolute" />
                            <div className="w-4 h-4 bg-danger rounded-full relative" />
                        </div>
                        <span className="font-bold text-lg">Listening...</span>
                    </div>
                    <p className="text-neutral-textSecondary text-sm">
                        Say: "<strong>Arjun 9 8 7 6 5 4 3 2 1 0 Class 10</strong>" or "<strong>Priya Class 9 9988776655</strong>"
                    </p>
                </div>
            )}

            {/* Live Transcript */}
            {transcript && (
                <div className="p-4 bg-gradient-to-r from-primary/5 to-primary/10 rounded-xl border border-primary/20">
                    <p className="text-xs text-primary uppercase font-bold tracking-wider mb-2">🎤 Hearing...</p>
                    <p className="text-neutral-text text-lg italic">{transcript}</p>
                </div>
            )}

            {/* Debug Info (can be hidden in production) */}
            {debugInfo && (
                <div className="p-2 bg-neutral-bg rounded text-xs text-neutral-textSecondary font-mono">
                    {debugInfo}
                </div>
            )}

            {/* Error Message */}
            {error && (
                <div className="p-4 bg-danger/10 rounded-xl border border-danger text-danger flex items-center gap-3">
                    <AlertCircle size={20} />
                    {error}
                </div>
            )}

            {/* Recognized Entries - GREEN LIGHT STYLE */}
            {entries.length > 0 && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="font-bold text-neutral-text flex items-center gap-2">
                            <Users size={18} className="text-success" />
                            Recognized Students ({entries.length})
                        </h3>
                        <span className="px-3 py-1 bg-success/10 text-success text-sm font-bold rounded-full border border-success/20">
                            ✓ {entries.filter(e => e.status === 'valid').length} Ready to Add
                        </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 max-h-72 overflow-y-auto pr-2">
                        {entries.map((entry, idx) => (
                            <div
                                key={idx}
                                className={clsx(
                                    "p-4 rounded-2xl border-2 flex items-center justify-between transition-all duration-300",
                                    "animate-scale-up",
                                    entry.status === 'valid'
                                        ? 'bg-gradient-to-r from-success/5 to-success/10 border-success shadow-[0_0_20px_rgba(34,197,94,0.2)]'
                                        : 'bg-danger/5 border-danger'
                                )}
                            >
                                <div className="flex items-center gap-4">
                                    {/* Success Icon */}
                                    <div className={clsx(
                                        "w-12 h-12 rounded-full flex items-center justify-center shadow-lg",
                                        entry.status === 'valid'
                                            ? 'bg-success text-white'
                                            : 'bg-danger text-white'
                                    )}>
                                        {entry.status === 'valid' ? <Check size={24} strokeWidth={3} /> : <AlertCircle size={24} />}
                                    </div>

                                    {/* Details */}
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="font-bold text-neutral-text text-xl">{entry.name}</span>
                                            {entry.className && (
                                                <span className="px-3 py-1 bg-primary text-white text-xs rounded-full font-bold shadow-sm">
                                                    {entry.className}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2 text-neutral-textSecondary">
                                            <Phone size={14} className="text-primary" />
                                            <span className="font-mono font-medium text-base tracking-wider">{entry.phoneNumber}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Remove Button */}
                                <button
                                    onClick={() => removeEntry(idx)}
                                    className="p-3 text-neutral-textSecondary hover:text-danger hover:bg-danger/10 rounded-full transition-all"
                                    title="Remove"
                                >
                                    <RotateCcw size={20} className="rotate-45" />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Instructions */}
            <div className="p-5 bg-gradient-to-br from-primary/5 to-primary/10 rounded-2xl border border-primary/20">
                <h4 className="font-bold text-primary mb-3 flex items-center gap-2">
                    <span className="text-xl">💡</span> Voice Entry Tips
                </h4>
                <ul className="text-sm text-neutral-textSecondary space-y-2">
                    <li className="flex items-start gap-2">
                        <span className="text-success font-bold">✓</span>
                        <span>Speak phone numbers <strong>digit by digit</strong>: "nine eight seven six..."</span>
                    </li>
                    <li className="flex items-start gap-2">
                        <span className="text-success font-bold">✓</span>
                        <span>Say class name anywhere: "<strong>Arjun Class 10</strong> 9876543210"</span>
                    </li>
                    <li className="flex items-start gap-2">
                        <span className="text-success font-bold">✓</span>
                        <span>Add multiple students one after another</span>
                    </li>
                    <li className="flex items-start gap-2">
                        <span className="text-primary font-bold">ℹ</span>
                        <span>You'll hear audio confirmation when a student is detected</span>
                    </li>
                </ul>
            </div>
        </div>
    );
};

export default StudentVoiceEntry;
