import React, { useState, useEffect, useRef } from 'react';
import { Ghost, Shield, Send, User, Lock, TerminalSquare, EyeOff, Eye, Settings, LogOut, ChevronDown, ChevronUp, Monitor, Sun, Moon } from 'lucide-react';

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(() => !!localStorage.getItem('access_token'));
  const [isIncognito, setIsIncognito] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  
  // Settings & Theme State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('themeMode') || 'light'); // 'light', 'dark', 'system'
  const [actualTheme, setActualTheme] = useState('light'); // resolved theme
  const [isThemeCollapseOpen, setIsThemeCollapseOpen] = useState(false);

  const [messages, setMessages] = useState([
    { id: 1, text: "System initialized. Secure connection established.", sender: 'bot' },
    { id: 2, text: "Welcome to the terminal. How can I assist you today?", sender: 'bot' }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Resolve theme
  useEffect(() => {
    if (themeMode === 'system') {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      setActualTheme(isDark ? 'dark' : 'light');
    } else {
      setActualTheme(themeMode);
    }
  }, [themeMode]);

  // Listen for system theme changes
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e) => {
      if (themeMode === 'system') {
        setActualTheme(e.matches ? 'dark' : 'light');
      }
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [themeMode]);

  // Auto-logout and activity tracking
  useEffect(() => {
    if (!isLoggedIn) return;

    const updateActivity = () => {
      localStorage.setItem('last_activity', Date.now().toString());
    };

    if (!localStorage.getItem('login_time')) {
      localStorage.setItem('login_time', Date.now().toString());
    }
    if (!localStorage.getItem('last_activity')) {
      localStorage.setItem('last_activity', Date.now().toString());
    }

    const activityEvents = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    let timeout;
    
    const handleActivity = () => {
      if (!timeout) {
        updateActivity();
        timeout = setTimeout(() => {
          timeout = null;
        }, 1000);
      }
    };

    activityEvents.forEach(event => document.addEventListener(event, handleActivity));

    const checkAuth = setInterval(() => {
      const loginTime = parseInt(localStorage.getItem('login_time') || '0', 10);
      const lastActivity = parseInt(localStorage.getItem('last_activity') || '0', 10);
      const now = Date.now();

      const twelveHours = 12 * 60 * 60 * 1000;
      const sixHours = 6 * 60 * 60 * 1000;

      if (now - loginTime > twelveHours || now - lastActivity > sixHours) {
        // Auto logout
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('login_time');
        localStorage.removeItem('last_activity');
        setIsLoggedIn(false);
        setIsSettingsOpen(false);
      }
    }, 60000); // Check every minute

    return () => {
      activityEvents.forEach(event => document.removeEventListener(event, handleActivity));
      clearInterval(checkAuth);
      if (timeout) clearTimeout(timeout);
    };
  }, [isLoggedIn]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    if (username.trim() && password.trim()) {
      try {
        const response = await fetch('/login/hardcoded-login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ username, password })
        });
        
        const data = await response.json();
        
        if (response.ok) {
          localStorage.setItem('access_token', data.access);
          localStorage.setItem('refresh_token', data.refresh);
          localStorage.setItem('login_time', Date.now().toString());
          localStorage.setItem('last_activity', Date.now().toString());
          if (data.theme) {
            setThemeMode(data.theme);
            localStorage.setItem('themeMode', data.theme);
          }
          setIsLoggedIn(true);
        } else {
          setLoginError(data.error || 'Login failed');
        }
      } catch (err) {
        setLoginError('Could not connect to server');
      }
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;

    const userMessage = inputMessage;
    const newMsg = { id: Date.now(), text: userMessage, sender: 'user' };
    setMessages([...messages, newMsg]);
    setInputMessage('');

    try {
      const endpoint = isIncognito ? '/ask_chatbot_incognito' : '/ask_chatbot';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        },
        body: JSON.stringify({ user_prompt: userMessage })
      });

      const data = await response.json();

      if (response.ok) {
        setMessages(prev => [...prev, {
          id: Date.now(),
          text: data.answer || "No response received.",
          sender: 'bot'
        }]);
      } else {
        setMessages(prev => [...prev, {
          id: Date.now(),
          text: `Error: ${data.error || 'Failed to get response'}`,
          sender: 'bot'
        }]);
      }
    } catch (err) {
      setMessages(prev => [...prev, {
        id: Date.now(),
        text: "Error: Could not connect to server.",
        sender: 'bot'
      }]);
    }
  };
  const handleThemeChange = async (newTheme) => {
    setThemeMode(newTheme);
    localStorage.setItem('themeMode', newTheme);
    if (isLoggedIn) {
      try {
        await fetch('/login/user-profile', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('access_token')}`
          },
          body: JSON.stringify({ theme: newTheme })
        });
      } catch (error) {
        console.error("Failed to save theme preference:", error);
      }
    }
  };

  const isDark = actualTheme === 'dark';

  // Theme object mapping based on mode and incognito state
  const getThemeVars = () => {
    if (isIncognito) {
      // Incognito Theme (Grey)
      if (isDark) {
        return {
          bg: "bg-zinc-950",
          gradient: "from-zinc-900 to-black",
          glass: "bg-zinc-500/10",
          glassOpaque: "bg-zinc-900/90",
          border: "border-zinc-500/20",
          textPrimary: "text-zinc-200",
          textSecondary: "text-zinc-400",
          accent: "text-zinc-300",
          accentBg: "bg-zinc-700/50",
          glow: "shadow-[0_8px_32px_0_rgba(161,161,170,0.1)]",
          inputBg: "bg-zinc-900/50",
          buttonBg: "bg-zinc-200 text-zinc-900 hover:bg-white",
          userBubble: "bg-zinc-700/50 text-zinc-200 border-zinc-600/30",
          botBubble: "bg-zinc-800/40 text-zinc-300 border-zinc-700/30",
        };
      } else {
        return {
          bg: "bg-gray-100",
          gradient: "from-gray-200 to-gray-100",
          glass: "bg-white/40",
          glassOpaque: "bg-white/90",
          border: "border-gray-300/50",
          textPrimary: "text-gray-900",
          textSecondary: "text-gray-600",
          accent: "text-gray-700",
          accentBg: "bg-gray-200/80",
          glow: "shadow-[0_8px_32px_0_rgba(156,163,175,0.2)]",
          inputBg: "bg-white/60",
          buttonBg: "bg-gray-800 text-white hover:bg-gray-700",
          userBubble: "bg-gray-200 text-gray-800 border-gray-300/50",
          botBubble: "bg-white/80 text-gray-800 border-gray-200",
        };
      }
    } else {
      // Normal Theme (Hacker Green)
      if (isDark) {
        return {
          bg: "bg-black",
          gradient: "from-green-950/20 to-black",
          glass: "bg-green-500/5",
          glassOpaque: "bg-green-950/90",
          border: "border-green-500/20",
          textPrimary: "text-green-400",
          textSecondary: "text-green-600",
          accent: "text-green-500",
          accentBg: "bg-green-900/50",
          glow: "shadow-[0_8px_32px_0_rgba(34,197,94,0.15)]",
          inputBg: "bg-black/50",
          buttonBg: "bg-green-500 text-black hover:bg-green-400",
          userBubble: "bg-green-900/30 text-green-300 border-green-500/30",
          botBubble: "bg-green-950/40 text-green-400 border-green-800/30",
        };
      } else {
        return {
          bg: "bg-green-50",
          gradient: "from-green-100 to-green-50",
          glass: "bg-white/50",
          glassOpaque: "bg-white/90",
          border: "border-green-300/50",
          textPrimary: "text-green-900",
          textSecondary: "text-green-700",
          accent: "text-green-600",
          accentBg: "bg-green-200/80",
          glow: "shadow-[0_8px_32px_0_rgba(34,197,94,0.1)]",
          inputBg: "bg-white/60",
          buttonBg: "bg-green-600 text-white hover:bg-green-500",
          userBubble: "bg-green-200/50 text-green-900 border-green-400/30",
          botBubble: "bg-white/80 text-green-900 border-green-300/30",
        };
      }
    }
  };

  const theme = getThemeVars();

  // Handle click outside to close settings
  const settingsRef = useRef(null);
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (settingsRef.current && !settingsRef.current.contains(event.target)) {
        setIsSettingsOpen(false);
        setIsThemeCollapseOpen(false);
      }
    };
    if (isSettingsOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    } else {
      document.removeEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isSettingsOpen]);

  // LOGIN SCREEN
  if (!isLoggedIn) {
    return (
      <div className={`min-h-screen ${theme.bg} bg-gradient-to-br ${theme.gradient} flex items-center justify-center p-4 transition-colors duration-500`}>
        <div className={`w-full max-w-md ${theme.glass} backdrop-blur-2xl border ${theme.border} rounded-3xl p-8 ${theme.glow} transition-all duration-500 relative overflow-hidden`}>
          <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-white/10 to-transparent pointer-events-none rounded-t-3xl"></div>
          
          <div className="flex flex-col items-center mb-8 relative z-10">
            <div className={`p-4 rounded-full ${theme.glass} border ${theme.border} mb-4 shadow-lg`}>
              <TerminalSquare size={40} className={theme.textPrimary} />
            </div>
            <h1 className={`text-2xl font-bold ${theme.textPrimary} tracking-wider text-center`}>
              SYSTEM_LOGIN
            </h1>
            <p className={`text-sm mt-2 ${theme.textSecondary} text-center`}>
              Enter credentials to continue.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6 relative z-10">
            {loginError && (
              <div className="bg-red-500/10 border border-red-500/50 text-red-500 px-4 py-2 rounded-xl text-center text-sm font-semibold tracking-wide">
                {loginError}
              </div>
            )}
            <div className="space-y-4">
              <div className="relative">
                <User className={`absolute left-4 top-1/2 -translate-y-1/2 ${theme.textSecondary}`} size={20} />
                <input 
                  type="text" 
                  placeholder="USERNAME" 
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={`w-full ${theme.inputBg} ${theme.textPrimary} border ${theme.border} rounded-xl py-3 pl-12 pr-4 focus:outline-none focus:ring-1 focus:ring-${isIncognito ? 'zinc' : 'green'}-500/50 transition-colors backdrop-blur-sm placeholder:opacity-50`}
                  required
                />
              </div>
              <div className="relative">
                <Lock className={`absolute left-4 top-1/2 -translate-y-1/2 ${theme.textSecondary}`} size={20} />
                <input 
                  type="password" 
                  placeholder="PASSWORD" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`w-full ${theme.inputBg} ${theme.textPrimary} border ${theme.border} rounded-xl py-3 pl-12 pr-4 focus:outline-none focus:ring-1 focus:ring-${isIncognito ? 'zinc' : 'green'}-500/50 transition-colors backdrop-blur-sm placeholder:opacity-50`}
                  required
                />
              </div>
            </div>
            
            <button 
              type="submit" 
              className={`w-full py-4 rounded-xl font-bold tracking-widest transition-all duration-300 ${theme.buttonBg} hover:shadow-lg backdrop-blur-md border border-white/10`}
            >
              AUTHENTICATE
            </button>
          </form>
        </div>
      </div>
    );
  }

  // CHAT SCREEN
  return (
    <div className={`min-h-screen ${theme.bg} bg-gradient-to-br ${theme.gradient} flex items-center justify-center transition-colors duration-500`}>
      {/* Full screen wrapper */}
      <div className={`w-full h-screen flex flex-col ${theme.glass} backdrop-blur-3xl overflow-hidden relative shadow-2xl transition-all duration-500`}>
        {/* Liquid Glass top reflection */}
        <div className="absolute top-0 left-0 right-0 h-16 bg-gradient-to-b from-white/10 to-transparent pointer-events-none"></div>

        {/* Header - Slimmer */}
        <div className={`px-4 py-2 sm:px-6 sm:py-3 border-b ${theme.border} flex justify-between items-center ${theme.glassOpaque} backdrop-blur-xl relative z-20 transition-all`}>
          <div className="flex items-center space-x-3">
            <div className={`p-1.5 sm:p-2 rounded-full ${theme.glass} border ${theme.border} shadow-inner transition-colors`}>
               {isIncognito ? <Ghost size={20} className={theme.textPrimary} /> : <TerminalSquare size={20} className={theme.textPrimary} />}
            </div>
            <div>
              <h1 className={`text-base sm:text-lg font-bold ${theme.textPrimary} tracking-widest leading-tight transition-colors`}>
                {isIncognito ? 'GHOST_PROTOCOL' : 'HACKER_NET'}
              </h1>
              <div className="flex items-center space-x-1.5 mt-0.5">
                <span className={`w-1.5 h-1.5 rounded-full ${isIncognito ? 'bg-zinc-400' : 'bg-green-500'} animate-pulse shadow-[0_0_8px_rgba(255,255,255,0.5)]`}></span>
                <span className={`text-[10px] sm:text-xs ${theme.textSecondary} transition-colors`}>
                  {isIncognito ? 'Encrypted & unlogged' : 'Connection secure'}
                </span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-3 relative" ref={settingsRef}>
            {/* Settings Button with Rotation Animation */}
            <button 
              onClick={() => setIsSettingsOpen(!isSettingsOpen)}
              className={`p-2 rounded-full ${theme.glass} border ${theme.border} ${theme.textPrimary} hover:bg-black/10 dark:hover:bg-white/10 transition-all duration-500 shadow-sm ${isSettingsOpen ? 'rotate-180' : 'rotate-0'}`}
              title="Settings"
            >
              <Settings size={20} />
            </button>

            {/* Settings Dialog / Popover */}
            {isSettingsOpen && (
              <div className={`absolute right-0 top-full mt-3 w-64 rounded-2xl ${theme.glassOpaque} backdrop-blur-2xl border ${theme.border} shadow-2xl p-2.5 z-50 animate-in fade-in zoom-in duration-200 origin-top-right`}>
                
                {/* 1. Theme Collapsible */}
                <div className="mb-1.5">
                  <button 
                    onClick={() => setIsThemeCollapseOpen(!isThemeCollapseOpen)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:${theme.accentBg} ${theme.textPrimary} transition-colors`}
                  >
                    <div className="flex items-center space-x-3">
                      {actualTheme === 'dark' ? <Moon size={18}/> : <Sun size={18}/>}
                      <span className="text-sm font-semibold tracking-wide">Theme</span>
                    </div>
                    <div className={`transition-transform duration-300 ${isThemeCollapseOpen ? 'rotate-180' : 'rotate-0'}`}>
                      <ChevronDown size={18}/>
                    </div>
                  </button>
                  
                  {/* Collapsible Content */}
                  <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isThemeCollapseOpen ? 'max-h-40 opacity-100 mt-1' : 'max-h-0 opacity-0'}`}>
                    <div className={`ml-3 pl-3 border-l-2 ${theme.border} space-y-1`}>
                      {[
                        { id: 'light', label: 'Light', icon: Sun },
                        { id: 'dark', label: 'Dark', icon: Moon },
                        { id: 'system', label: 'System', icon: Monitor }
                      ].map((t) => (
                        <button
                          key={t.id}
                          onClick={() => handleThemeChange(t.id)}
                          className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 ${
                            themeMode === t.id 
                              ? `${theme.accentBg} ${theme.textPrimary} font-bold shadow-sm` 
                              : `hover:${theme.accentBg} ${theme.textSecondary} hover:${theme.textPrimary}`
                          }`}
                        >
                          <t.icon size={16} />
                          <span>{t.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 2. Incognito Toggle */}
                <button 
                  onClick={() => setIsIncognito(!isIncognito)}
                  className={`w-full flex items-center justify-between px-3 py-3 rounded-xl hover:${theme.accentBg} ${theme.textPrimary} transition-colors mb-1.5 group`}
                >
                  <div className="flex items-center space-x-3">
                    {isIncognito ? <EyeOff size={18}/> : <Eye size={18}/>}
                    <span className="text-sm font-semibold tracking-wide">Incognito</span>
                  </div>
                  {/* Toggle Switch UI with smooth animation */}
                  <div className={`w-10 h-5 rounded-full relative transition-colors duration-300 ${isIncognito ? (isDark ? 'bg-zinc-500' : 'bg-gray-800') : 'bg-gray-300 dark:bg-gray-700'}`}>
                    <div className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-300 ease-spring ${isIncognito ? 'translate-x-5' : 'translate-x-0'}`}></div>
                  </div>
                </button>

                <div className={`h-px w-full ${theme.border} my-2`}></div>

                {/* 3. Logout */}
                <button 
                  onClick={() => {
                    localStorage.removeItem('access_token');
                    localStorage.removeItem('refresh_token');
                    localStorage.removeItem('login_time');
                    localStorage.removeItem('last_activity');
                    setIsLoggedIn(false);
                    setIsSettingsOpen(false);
                  }}
                  className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl hover:bg-red-500/15 text-red-500 transition-colors group`}
                >
                  <LogOut size={18} className="group-hover:-translate-x-0.5 transition-transform" />
                  <span className="text-sm font-bold tracking-wide">Logout</span>
                </button>

              </div>
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 relative z-10">
          {messages.map((msg) => (
            <div 
              key={msg.id} 
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div 
                className={`max-w-[85%] sm:max-w-[75%] p-3 sm:p-4 rounded-2xl backdrop-blur-xl border shadow-lg transition-colors duration-300 ${
                  msg.sender === 'user' 
                    ? `${theme.userBubble} rounded-tr-sm` 
                    : `${theme.botBubble} rounded-tl-sm`
                }`}
              >
                <p className="leading-relaxed whitespace-pre-wrap text-sm sm:text-base drop-shadow-sm">{msg.text}</p>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area - Slimmer */}
        <div className={`p-2 sm:p-3 border-t ${theme.border} ${theme.glassOpaque} backdrop-blur-2xl relative z-10 transition-colors`}>
          <form onSubmit={handleSendMessage} className="relative flex items-center max-w-6xl mx-auto shadow-inner rounded-xl">
            <span className={`absolute left-3 font-bold ${theme.accent}`}>&gt;</span>
            <input 
              type="text" 
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Enter command..." 
              className={`w-full ${theme.inputBg} ${theme.textPrimary} border ${theme.border} rounded-xl py-2.5 sm:py-3 pl-8 pr-12 focus:outline-none focus:ring-1 focus:ring-${isIncognito ? 'zinc' : 'green'}-500/50 transition-all duration-300 backdrop-blur-md placeholder:opacity-40 shadow-sm text-sm sm:text-base`}
            />
            <button 
              type="submit" 
              className={`absolute right-1.5 p-1.5 sm:p-2 rounded-lg ${theme.buttonBg} transition-all duration-300 border border-white/10`}
              disabled={!inputMessage.trim()}
            >
              <Send size={18} />
            </button>
          </form>
        </div>
        
      </div>
    </div>
  );
}

export default App;