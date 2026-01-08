import { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Play, Pause, RotateCcw, Check, AlertCircle } from 'lucide-react';
import { clsx } from 'clsx';
import Fuse from 'fuse.js';

interface Student {
    _id: string;
    name: string;
}

interface VoiceEntryProps {
    students: Student[];
    maxMarks: number;
    passMarks: number;
    onDataUpdate: (data: { studentId: string; marks: number }[]) => void;
}

interface TranscriptEntry {
    studentId: string;
    studentName: string;
    marks: number;
    status: 'valid' | 'exceeds' | 'below-pass' | 'not-found';
    raw: string;
}

const VoiceEntry = ({ students, maxMarks, passMarks, onDataUpdate }: VoiceEntryProps) => {
    const [isListening, setIsListening] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [entries, setEntries] = useState<TranscriptEntry[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [supported, setSupported] = useState(true);

    const recognitionRef = useRef<any>(null);
    const fuseRef = useRef<Fuse<Student> | null>(null);

    useEffect(() => {
        // Initialize Fuse.js for fuzzy matching
        fuseRef.current = new Fuse(students, {
            keys: ['name'],
            threshold: 0.4,
            includeScore: true
        });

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
                processTranscript(finalTranscript);
            }
            setTranscript(interimTranscript);
        };

        recognition.onerror = (event: any) => {
            console.error('Speech recognition error:', event.error);
            if (event.error === 'not-allowed') {
                setError('Microphone access denied. Please allow microphone access.');
            } else {
                setError(`Error: ${event.error}`);
            }
            setIsListening(false);
        };

        recognition.onend = () => {
            if (isListening && !isPaused) {
                recognition.start();
            }
        };

        recognitionRef.current = recognition;

        return () => {
            if (recognitionRef.current) {
                recognitionRef.current.stop();
            }
        };
    }, [students, isListening, isPaused]);

    const processTranscript = (text: string) => {
        // Clean text: remove punctuation and common filler words
        let cleanText = text.replace(/[.,;]/g, ' ').toLowerCase();
        const fillers = ['marks', 'score', 'points', 'is', 'equals', 'roll number', 'roll'];
        fillers.forEach(word => {
            cleanText = cleanText.replace(new RegExp(`\\b${word}\\b`, 'g'), ' ');
        });

        // Regex 1: "Name 20"
        const patternNameFirst = /([a-z\s]+?)\s+(\d{1,3})/g;
        // Regex 2: "20 for Name" or just "20 Name"
        const patternScoreFirst = /(\d{1,3})\s+(?:for\s+)?([a-z\s]+?)(?=\s|\d|$)/g;

        const newEntries: TranscriptEntry[] = [];

        // Helper to process matches
        const addMatch = (name: string, marksStr: string, raw: string) => {
            const marks = parseInt(marksStr);
            if (isNaN(marks)) return;

            // Fuzzy match student name
            const results = fuseRef.current?.search(name.trim());
            const bestMatch = results && results.length > 0 ? results[0] : null;

            if (bestMatch && (bestMatch.score || 1) < 0.4) {
                const status = marks > maxMarks ? 'exceeds' :
                    marks < passMarks ? 'below-pass' : 'valid';

                newEntries.push({
                    studentId: bestMatch.item._id,
                    studentName: bestMatch.item.name,
                    marks,
                    status,
                    raw
                });

                if (status === 'exceeds') {
                    speak(`Max marks is ${maxMarks}.`);
                } else {
                    // Optional: Confirm valid entry
                    // speak(`${bestMatch.item.name} ${marks}`);
                }
            } else {
                // If student not found, add as 'not-found'
                newEntries.push({
                    studentId: '',
                    studentName: name.trim(),
                    marks,
                    status: 'not-found',
                    raw
                });
            }
        };

        // Execute Name-First Pattern
        let match;
        while ((match = patternNameFirst.exec(cleanText)) !== null) {
            addMatch(match[1], match[2], match[0]);
        }

        // Execute Score-First Pattern
        while ((match = patternScoreFirst.exec(cleanText)) !== null) {
            addMatch(match[2], match[1], match[0]);
        }


        if (newEntries.length > 0) {
            setEntries(prev => {
                // Replace entries for same students, add new ones
                const updated = [...prev];
                newEntries.forEach(ne => {
                    const existingIdx = updated.findIndex(e => e.studentId === ne.studentId && ne.studentId);
                    if (existingIdx >= 0) {
                        updated[existingIdx] = ne;
                    } else {
                        updated.push(ne);
                    }
                });
                return updated;
            });

            // Notify parent
            const validData = newEntries
                .filter(e => e.status !== 'not-found' && e.studentId)
                .map(e => ({ studentId: e.studentId, marks: e.marks }));
            if (validData.length > 0) {
                onDataUpdate(validData);
            }
        }
    };

    const speak = (text: string) => {
        if ('speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'en-IN';
            utterance.rate = 1.1;
            window.speechSynthesis.speak(utterance);
        }
    };

    const startListening = () => {
        setError(null);
        setIsListening(true);
        setIsPaused(false);
        recognitionRef.current?.start();
    };

    const pauseListening = () => {
        setIsPaused(true);
        recognitionRef.current?.stop();
    };

    const resumeListening = () => {
        setIsPaused(false);
        recognitionRef.current?.start();
    };

    const stopListening = () => {
        setIsListening(false);
        setIsPaused(false);
        recognitionRef.current?.stop();
    };

    const clearEntries = () => {
        setEntries([]);
        setTranscript('');
    };

    if (!supported) {
        return (
            <div className="p-8 text-center bg-warning/10 rounded-2xl border border-warning">
                <AlertCircle className="mx-auto text-warning mb-4" size={48} />
                <h3 className="text-lg font-bold text-neutral-text mb-2">Voice Entry Not Supported</h3>
                <p className="text-neutral-textSecondary">
                    Your browser doesn't support voice recognition. Please use Chrome or Edge, or switch to manual entry.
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
                        className="btn-primary px-8 py-4 rounded-2xl flex items-center gap-3 text-lg"
                    >
                        <Mic size={24} />
                        Start Recording
                    </button>
                ) : (
                    <>
                        {isPaused ? (
                            <button
                                onClick={resumeListening}
                                className="bg-success text-white px-6 py-3 rounded-xl flex items-center gap-2 font-bold"
                            >
                                <Play size={20} />
                                Resume
                            </button>
                        ) : (
                            <button
                                onClick={pauseListening}
                                className="bg-warning text-white px-6 py-3 rounded-xl flex items-center gap-2 font-bold"
                            >
                                <Pause size={20} />
                                Pause
                            </button>
                        )}
                        <button
                            onClick={stopListening}
                            className="bg-danger text-white px-6 py-3 rounded-xl flex items-center gap-2 font-bold"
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
                <div className="flex items-center justify-center gap-3 text-primary">
                    <div className="w-3 h-3 bg-danger rounded-full animate-pulse" />
                    <span className="font-bold">Listening... Say "Name Marks" (e.g., "Arjun 18")</span>
                </div>
            )}

            {/* Live Transcript */}
            {transcript && (
                <div className="p-4 bg-neutral-bg rounded-xl border border-neutral-border">
                    <p className="text-sm text-neutral-textSecondary uppercase font-bold tracking-wider mb-2">Live Transcript</p>
                    <p className="text-neutral-text italic">{transcript}</p>
                </div>
            )}

            {/* Error Message */}
            {error && (
                <div className="p-4 bg-danger/10 rounded-xl border border-danger text-danger flex items-center gap-3">
                    <AlertCircle size={20} />
                    {error}
                </div>
            )}

            {/* Recognized Entries */}
            {entries.length > 0 && (
                <div className="space-y-3">
                    <h3 className="font-bold text-neutral-text">Recognized Entries ({entries.length})</h3>
                    {entries.map((entry, idx) => (
                        <div
                            key={idx}
                            className={clsx(
                                "p-4 rounded-xl border flex items-center justify-between",
                                entry.status === 'valid' ? 'bg-success/5 border-success' :
                                    entry.status === 'exceeds' ? 'bg-danger/5 border-danger' :
                                        entry.status === 'below-pass' ? 'bg-warning/5 border-warning' :
                                            'bg-neutral-bg border-neutral-border'
                            )}
                        >
                            <div className="flex items-center gap-3">
                                {entry.status === 'valid' && <Check className="text-success" size={20} />}
                                {entry.status === 'exceeds' && <AlertCircle className="text-danger" size={20} />}
                                {entry.status === 'below-pass' && <AlertCircle className="text-warning" size={20} />}
                                {entry.status === 'not-found' && <AlertCircle className="text-neutral-textSecondary" size={20} />}

                                <span className="font-bold text-neutral-text">{entry.studentName}</span>
                            </div>

                            <div className="flex items-center gap-4">
                                <span className={clsx(
                                    "font-black text-lg",
                                    entry.status === 'valid' ? 'text-success' :
                                        entry.status === 'exceeds' ? 'text-danger' :
                                            entry.status === 'below-pass' ? 'text-warning' :
                                                'text-neutral-textSecondary'
                                )}>
                                    {entry.marks}/{maxMarks}
                                </span>

                                {entry.status === 'exceeds' && (
                                    <span className="text-xs text-danger">Exceeds max!</span>
                                )}
                                {entry.status === 'below-pass' && (
                                    <span className="text-xs text-warning">Below pass</span>
                                )}
                                {entry.status === 'not-found' && (
                                    <span className="text-xs text-neutral-textSecondary">Student not found</span>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Instructions */}
            <div className="p-4 bg-primary/5 rounded-xl border border-primary/20">
                <h4 className="font-bold text-primary mb-2">💡 Tips for Voice Entry</h4>
                <ul className="text-sm text-neutral-textSecondary space-y-1">
                    <li>• Speak naturally: "<strong>Arjun 18</strong>" OR "<strong>20 for Priya</strong>"</li>
                    <li>• Filler words like "marks", "score", "is" are automatically ignored</li>
                    <li>• The system will fuzzy-match names even with minor pronunciation differences</li>
                    <li>• You'll hear audio feedback if marks exceed the maximum</li>
                </ul>
            </div>
        </div>
    );
};

export default VoiceEntry;
