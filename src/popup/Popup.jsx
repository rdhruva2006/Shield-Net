import React, { useState, useEffect } from 'react';
import { Shield, ShieldAlert, Activity, GitCommit, Settings, Power } from 'lucide-react';

const Popup = () => {
    const [isProtected, setIsProtected] = useState(true);
    const [threatCount, setThreatCount] = useState(0);
    const [lastSync, setLastSync] = useState(null);

    useEffect(() => {
        // Poll background script for stats
        const fetchStats = async () => {
            // ... [Fetch implementation remains same initially but we'll also load storage first]
        };

        // 1. Fetch initial stats from local storage directly for immediate threat count load
        if (chrome && chrome.storage && chrome.storage.local) {
            chrome.storage.local.get(['threats_banned'], (result) => {
                if (result.threats_banned !== undefined) {
                    setThreatCount(result.threats_banned);
                }
            });
        }

        // 2. Fetch network stats (isProtected, sync time) from background script manually
        const fetchBackgroundStats = () => {
            if (chrome && chrome.runtime && chrome.runtime.sendMessage) {
                chrome.runtime.sendMessage({ type: 'GET_STATS' }, (response) => {
                    if (response) {
                        setIsProtected(response.isProtected);
                        setLastSync(response.lastSync);
                    }
                });
            }
        };

        fetchBackgroundStats();

        // 3. Listen for live storage changes (the main fix for instant UI update)
        const handleStorageChange = (changes, namespace) => {
            if (namespace === 'local' && changes.threats_banned) {
                setThreatCount(changes.threats_banned.newValue);
            }
        };

        if (chrome && chrome.storage && chrome.storage.onChanged) {
            chrome.storage.onChanged.addListener(handleStorageChange);
        }

        // Keep interval for regular connectivity/sync time checks
        const interval = setInterval(fetchBackgroundStats, 3000);

        return () => {
            clearInterval(interval);
            if (chrome && chrome.storage && chrome.storage.onChanged) {
                chrome.storage.onChanged.removeListener(handleStorageChange);
            }
        };
    }, []);

    const toggleProtection = async () => {
        const newState = !isProtected;
        setIsProtected(newState);

        if (chrome && chrome.runtime && chrome.runtime.sendMessage) {
            chrome.runtime.sendMessage({
                type: 'SET_PROTECTION',
                payload: newState
            });
        }
    };

    const formatTime = (timestamp) => {
        if (!timestamp) return "Awaiting Sync...";
        const date = new Date(timestamp);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    };

    return (
        <div className="flex flex-col h-full bg-[#0f1115] text-gray-100 p-4 font-sans border border-gray-800 rounded-lg shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-800">
                <div className="flex items-center space-x-3">
                    <div className={`p-2 rounded-lg ${isProtected ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                        {isProtected ? <Shield size={22} className="fill-current" /> : <ShieldAlert size={22} className="fill-current" />}
                    </div>
                    <div>
                        <h1 className="text-lg font-bold tracking-tight text-white leading-tight">Shield Net</h1>
                        <p className="text-xs text-gray-400 font-medium">Distributed AI Security</p>
                    </div>
                </div>
                <button className="text-gray-500 hover:text-gray-300 transition-colors p-1 rounded-md hover:bg-gray-800">
                    <Settings size={18} />
                </button>
            </div>

            {/* Main Content */}
            <div className="flex-1 space-y-4">

                {/* Main Status Toggle Card */}
                <div className="bg-gray-800/40 rounded-xl p-4 border border-gray-700/50 backdrop-blur-sm shadow-inner flex items-center justify-between">
                    <div className="flex flex-col">
                        <span className="text-sm font-semibold text-gray-300">Protection Status</span>
                        <span className={`text-xs mt-1 font-medium ${isProtected ? 'text-emerald-400' : 'text-red-400'}`}>
                            {isProtected ? 'Active & Monitoring' : 'Protection Disabled'}
                        </span>
                    </div>

                    <button
                        onClick={toggleProtection}
                        className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 focus:ring-offset-gray-900 ${isProtected ? 'bg-emerald-500' : 'bg-gray-600'
                            }`}
                    >
                        <span className="sr-only">Toggle Protection</span>
                        <span
                            className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${isProtected ? 'translate-x-6' : 'translate-x-1'
                                }`}
                        />
                    </button>
                </div>

                {/* Threat Counters Grid */}
                <div className="grid grid-cols-2 gap-3">
                    <div className="bg-gray-800/40 rounded-xl p-3 border border-gray-700/50 flex flex-col items-center justify-center text-center">
                        <Activity size={18} className="text-red-400 mb-2 opacity-80" />
                        <span className="text-2xl font-bold text-white tracking-wider">{threatCount}</span>
                        <span className="text-[10px] uppercase tracking-widest text-gray-400 mt-1 font-semibold">Threats Banned</span>
                    </div>

                    <div className="bg-gray-800/40 rounded-xl p-3 border border-gray-700/50 flex flex-col items-center justify-center text-center">
                        <GitCommit size={18} className="text-blue-400 mb-2 opacity-80" />
                        <span className="text-sm font-bold text-white font-mono mt-1 tracking-tight">
                            {formatTime(lastSync)}
                        </span>
                        <span className="text-[10px] uppercase tracking-widest text-gray-400 mt-1 font-semibold">Last FL Sync</span>
                    </div>
                </div>
            </div>

            {/* Footer System Status */}
            <div className="mt-4 pt-3 border-t border-gray-800 text-xs text-gray-500 flex items-center justify-center space-x-2">
                <span className="relative flex h-2 w-2">
                    <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isProtected ? 'bg-emerald-400' : 'bg-red-400'}`}></span>
                    <span className={`relative inline-flex rounded-full h-2 w-2 ${isProtected ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
                </span>
                <span className="font-medium tracking-wide">
                    {isProtected ? "Secure Neural Link Active" : "System Vulnerable"}
                </span>
            </div>
        </div>
    );
};

export default Popup;
