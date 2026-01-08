import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import axios from 'axios';
import { Phone, Hash, ArrowRight, ShieldCheck, AlertCircle, ChevronLeft } from 'lucide-react';


const StudentLogin = () => {
    const [formData, setFormData] = useState({ phoneNumber: '', tuitionCode: '', password: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const { login } = useAuth();
    const navigate = useNavigate();

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const res = await axios.post('http://localhost:3001/api/auth/student/login', formData);
            login(res.data);
            navigate('/student/dashboard');
        } catch (err: any) {
            setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-neutral-bg p-4 font-sans">
            <div className="max-w-[440px] w-full bg-white rounded-2xl shadow-elevation-3 border border-neutral-border overflow-hidden animate-fade-in">
                {/* Visual Header */}
                <div className="bg-primary p-8 text-center relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-full opacity-10">
                        <svg width="100%" height="100%"><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="1" /></pattern><rect width="100%" height="100%" fill="url(#grid)" /></svg>
                    </div>
                    <div className="relative z-10 flex flex-col items-center">
                        <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mb-4 shadow-inner">
                            <span className="text-white text-3xl font-black">T</span>
                        </div>
                        <h2 className="text-white text-2xl font-bold tracking-tight">Student Portal</h2>
                        <p className="text-white/80 text-sm mt-1">Professional Tuition Management</p>
                    </div>
                </div>

                <div className="p-8">
                    {error && (
                        <div className="bg-red-50 border border-red-100 text-danger p-4 rounded-xl mb-6 flex items-start space-x-3 text-sm animate-shake">
                            <AlertCircle size={18} className="shrink-0 mt-0.5" />
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="space-y-4">
                        <div className="space-y-1.5">
                            <label className="block text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Phone Number</label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                                    <Phone size={18} className="text-neutral-textSecondary" />
                                </div>
                                <input
                                    type="tel"
                                    required
                                    className="w-full pl-11 pr-4 py-3 bg-neutral-bg border border-neutral-border rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all placeholder:text-neutral-textSecondary/50 font-medium"
                                    value={formData.phoneNumber}
                                    onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                                    placeholder="10 digit number"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Tuition Code</label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                                    <Hash size={18} className="text-neutral-textSecondary" />
                                </div>
                                <input
                                    type="text"
                                    required
                                    className="w-full pl-11 pr-4 py-3 bg-neutral-bg border border-neutral-border rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all placeholder:text-neutral-textSecondary/50 font-medium uppercase tracking-wider"
                                    value={formData.tuitionCode}
                                    onChange={(e) => setFormData({ ...formData, tuitionCode: e.target.value.toUpperCase() })}
                                    placeholder="TXXXXXX"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-xs font-bold text-neutral-textSecondary uppercase tracking-widest">Password</label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                                    <ShieldCheck size={18} className="text-neutral-textSecondary" />
                                </div>
                                <input
                                    type="password"
                                    required
                                    className="w-full pl-11 pr-4 py-3 bg-neutral-bg border border-neutral-border rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all placeholder:text-neutral-textSecondary/50 font-medium"
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    placeholder="Enter your password"
                                />
                            </div>
                            <div className="flex justify-end">
                                <a
                                    href="mailto:tuitixcontact@gmail.com"
                                    className="text-[10px] text-primary hover:underline font-bold uppercase tracking-wide"
                                >
                                    Forgot Password?
                                </a>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full btn-primary py-3.5 shadow-lg shadow-primary/20 flex items-center justify-center group"
                        >
                            <span>{loading ? 'Processing...' : 'Secure Login'}</span>
                            {!loading && <ArrowRight size={18} className="ml-2 group-hover:translate-x-1 transition-transform" />}
                        </button>

                        <p className="text-center text-[10px] text-neutral-textSecondary pt-4 border-t border-neutral-border mt-2">
                            For password recovery, contact <span className="text-primary font-bold">tuitixcontact@gmail.com</span>
                        </p>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default StudentLogin;
