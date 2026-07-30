import React, { useState, useEffect, useRef } from 'react';
import { Ghost, Shield, Send, User, Lock, TerminalSquare, EyeOff, Eye, Settings, LogOut, ChevronDown, ChevronUp, Monitor, Sun, Moon, Activity, PanelLeft, Plus, MessageSquare, Trash2, Edit2, Check, X, Paperclip } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(() => !!localStorage.getItem('access_token'));
  const [isIncognito, setIsIncognito] = useState(false);
  const [isStream, setIsStream] = useState(() => localStorage.getItem('stream_preference') === 'true');
  const [availableModels, setAvailableModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState(() => localStorage.getItem('selected_model') || 'llama3.2');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  
  // Settings & Theme State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('themeMode') || 'light'); // 'light', 'dark', 'system'
  const [actualTheme, setActualTheme] = useState('light'); // resolved theme
  const [isThemeCollapseOpen, setIsThemeCollapseOpen] = useState(false);
  
  // Sidebar & Windows State
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [chatWindows, setChatWindows] = useState([]);
  const [chatWindowId, setChatWindowId] = useState(() => {
    let id = sessionStorage.getItem('chatWindowId');
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem('chatWindowId', id);
    }
    return id;
  });

  const fetchChatWindows = () => {
    if (isLoggedIn && !isIncognito) {
      fetch('/chat_windows', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        }
      })
      .then(res => res.json())
      .then(data => {
        if (data.windows) setChatWindows(data.windows);
      })
      .catch(err => console.error("Failed to fetch windows:", err));
    }
  };

  useEffect(() => {
    fetchChatWindows();
  }, [isLoggedIn, isIncognito]);

  const handleNewChat = () => {
    const newId = crypto.randomUUID();
    setChatWindowId(newId);
    sessionStorage.setItem('chatWindowId', newId);
    setMessages([
      { id: 1, text: `System initialized! Ready for a new session.`, sender: 'bot' }
    ]);
  };

  const switchChatWindow = (id) => {
    setChatWindowId(id);
    sessionStorage.setItem('chatWindowId', id);
    // Messages will be fetched by the existing useEffect hook
  };

  // Context Menu & Rename State
  const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0, windowId: null });
  const [editingWindowId, setEditingWindowId] = useState(null);
  const [tempTitle, setTempTitle] = useState('');

  const handleContextMenu = (e, windowId) => {
    e.preventDefault();
    setContextMenu({
      visible: true,
      x: e.clientX,
      y: e.clientY,
      windowId
    });
  };

  const closeContextMenu = () => {
    setContextMenu(prev => ({ ...prev, visible: false }));
  };

  useEffect(() => {
    const handleGlobalClick = () => closeContextMenu();
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, []);

  const startRename = (windowId, currentTitle) => {
    setEditingWindowId(windowId);
    setTempTitle(currentTitle);
    closeContextMenu();
  };

  const submitRename = async (windowId) => {
    if (!tempTitle.trim()) {
      setEditingWindowId(null);
      return;
    }
    try {
      const response = await fetch(`/chat_window/${windowId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        },
        body: JSON.stringify({ chat_window_title: tempTitle })
      });
      if (response.ok) {
        setChatWindows(prev => prev.map(w => w.chat_window_id === windowId ? { ...w, chat_window_title: tempTitle } : w));
      }
    } catch (err) {
      console.error("Failed to rename:", err);
    }
    setEditingWindowId(null);
  };

  const deleteWindow = async (windowId) => {
    try {
      const response = await fetch(`/chat_window/${windowId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        }
      });
      if (response.ok) {
        setChatWindows(prev => prev.filter(w => w.chat_window_id !== windowId));
        if (chatWindowId === windowId) {
          handleNewChat();
        }
      }
    } catch (err) {
      console.error("Failed to delete window:", err);
    }
    closeContextMenu();
  };

  const deleteAllHistory = async () => {
    if (window.confirm("Are you sure you want to delete ALL chat history? This cannot be undone.")) {
      try {
        const response = await fetch('/chat_windows', {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('access_token')}`
          }
        });
        if (response.ok) {
          setChatWindows([]);
          handleNewChat();
        }
      } catch (err) {
        console.error("Failed to delete all history:", err);
      }
    }
  };

  const [messages, setMessages] = useState(() => {
    const storedUsername = localStorage.getItem('username') || 'User';
    const hour = new Date().getHours();
    let greeting = 'Good evening';
    if (hour < 12) greeting = 'Good morning';
    else if (hour < 18) greeting = 'Good afternoon';
    else if (hour < 22) greeting = 'Good evening';
    else greeting = 'Goodnight';

    return [
      { id: 1, text: `System initialized! ${greeting} ${storedUsername}. Let's do something amazing!`, sender: 'bot' }
    ];
  });

  // Fetch chat history on load
  useEffect(() => {
    if (isLoggedIn && !isIncognito) {
      fetch(`/chat_history/${chatWindowId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        }
      })
      .then(res => {
        if (res.status === 401) {
          performLogout();
          throw new Error('Unauthorized');
        }
        return res.json();
      })
      .then(data => {
        const storedUsername = localStorage.getItem('username') || 'User';
        const hour = new Date().getHours();
        let greeting = 'Good evening';
        if (hour < 12) greeting = 'Good morning';
        else if (hour < 18) greeting = 'Good afternoon';
        else if (hour < 22) greeting = 'Good evening';
        else greeting = 'Goodnight';

        const defaultMsg = [{ id: 1, text: `System initialized! ${greeting} ${storedUsername}. Let's do something amazing!`, sender: 'bot' }];

        if (data.messages && data.messages.length > 0) {
          const loadedMessages = [defaultMsg[0]];
          
          data.messages.forEach((msg, idx) => {
            loadedMessages.push({ id: `user-${idx}`, text: msg.user_prompt, sender: 'user', isIncognito: false });
            if (msg.llm_response) {
              loadedMessages.push({ id: `bot-${idx}`, text: msg.llm_response, sender: 'bot', isIncognito: false });
            }
          });
          setMessages(loadedMessages);
        } else {
          setMessages(defaultMsg);
        }
      })
      .catch(err => console.error("Failed to fetch history:", err));
    }
  }, [isLoggedIn, chatWindowId, isIncognito]);

  useEffect(() => {
    if (!isIncognito) {
      setMessages(prev => prev.filter(msg => !msg.isIncognito));
    }
  }, [isIncognito]);
  const [inputMessage, setInputMessage] = useState('');
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const paperclipButtonRef = useRef(null);
  const uploadPopupRef = useRef(null);
  
  const [isFileUploadPopupOpen, setIsFileUploadPopupOpen] = useState(false);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        uploadPopupRef.current &&
        !uploadPopupRef.current.contains(event.target) &&
        paperclipButtonRef.current &&
        !paperclipButtonRef.current.contains(event.target)
      ) {
        setIsFileUploadPopupOpen(false);
      }
    };

    if (isFileUploadPopupOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isFileUploadPopupOpen]);

  const triggerFileInput = () => {
      fileInputRef.current.click();
      setIsFileUploadPopupOpen(false);
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) {
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        },
        body: formData
      });

      if (response.ok) {
        const data = await response.json();
        console.log('File uploaded successfully:', data.file_path);
        setMessages(prev => [...prev, {
          id: Date.now(),
          text: `File uploaded: ${file.name}`,
          sender: 'bot'
        }]);
      } else {
        const errData = await response.json();
        setMessages(prev => [...prev, {
          id: Date.now(),
          text: `Error uploading file: ${errData.error || 'Upload failed'}`,
          sender: 'bot'
        }]);
      }
    } catch (error) {
      setMessages(prev => [...prev, {
        id: Date.now(),
        text: 'Error: Could not connect to server for file upload.',
        sender: 'bot'
      }]);
    }

    event.target.value = null;
  };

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

  const performLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('login_time');
    localStorage.removeItem('last_activity');
    setIsLoggedIn(false);
    setIsSettingsOpen(false);
  };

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
        performLogout();
      }
    }, 60000); // Check every minute

    return () => {
      activityEvents.forEach(event => document.removeEventListener(event, handleActivity));
      clearInterval(checkAuth);
      if (timeout) clearTimeout(timeout);
    };
  }, [isLoggedIn]);

  // Fetch available models
  useEffect(() => {
    if (isLoggedIn) {
      fetch('/models', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        }
      })
      .then(res => {
        if (res.status === 401) {
          performLogout();
          throw new Error('Unauthorized');
        }
        return res.json();
      })
      .then(data => {
        if (data.models && Array.isArray(data.models)) {
          setAvailableModels(data.models);
        }
      })
      .catch(err => console.error("Failed to fetch models:", err));
    }
  }, [isLoggedIn]);

  const handleModelChange = (e) => {
    const newModel = e.target.value;
    setSelectedModel(newModel);
    localStorage.setItem('selected_model', newModel);
  };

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
          localStorage.setItem('username', username);
          if (data.theme) {
            setThemeMode(data.theme);
            localStorage.setItem('themeMode', data.theme);
          }
          if (data.stream_preference !== undefined) {
            setIsStream(data.stream_preference);
            localStorage.setItem('stream_preference', data.stream_preference);
          }
          
          const hour = new Date().getHours();
          let greeting = 'Good evening';
          if (hour < 12) greeting = 'Good morning';
          else if (hour < 18) greeting = 'Good afternoon';
          else if (hour < 22) greeting = 'Good evening';
          else greeting = 'Goodnight';
          
          setMessages([{ id: 1, text: `System initialized! ${greeting} ${username}. Let's do something amazing!`, sender: 'bot' }]);
          setIsLoggedIn(true);
        } else {
          setLoginError(data.error || 'Login failed');
        }
      } catch (err) {
        setLoginError('Could not connect to server');
      }
    }
  };

  const [isBotTyping, setIsBotTyping] = useState(false);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;

    const userMessage = inputMessage;
    const newMsg = { id: Date.now(), text: userMessage, sender: 'user', isIncognito };
    setMessages([...messages, newMsg]);
    setInputMessage('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    setIsBotTyping(true);

    try {
      const endpoint = isIncognito ? '/ask_chatbot_incognito' : '/ask_chatbot';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        },
        body: JSON.stringify({ 
          user_prompt: userMessage, 
          stream: isStream, 
          model: selectedModel,
          chat_window_id: chatWindowId
        })
      });

      if (response.status === 401) {
        performLogout();
        setIsBotTyping(false);
        return;
      }

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        setIsBotTyping(false);
        setMessages(prev => [...prev, {
          id: Date.now(),
          text: `Error: ${errData.error || 'Failed to get response'}`,
          sender: 'bot',
          isIncognito
        }]);
        return;
      }

      if (isStream) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        const botMessageId = Date.now();
        let isFirstChunk = true;

        // Create empty placeholder message for the bot
        setMessages(prev => [...prev, {
          id: botMessageId,
          text: '',
          sender: 'bot',
          isIncognito
        }]);

        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            if(isFirstChunk) setIsBotTyping(false);
            break;
          };

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          
          // Keep the last partial line in the buffer
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmedLine = line.trim();
            // Server-Sent Events start with "data: "
            if (trimmedLine.startsWith('data: ')) {
              try {
                // Extract the JSON payload after "data: "
                const jsonPayload = trimmedLine.substring(6);
                const parsed = JSON.parse(jsonPayload);
                if (parsed.answer) {
                  if (isFirstChunk) {
                    setIsBotTyping(false);
                    isFirstChunk = false;
                  }
                  setMessages(prev => prev.map(msg => 
                    msg.id === botMessageId 
                      ? { ...msg, text: msg.text + parsed.answer }
                      : msg
                  ));
                }
              } catch (parseError) {
                console.error("Error parsing stream chunk:", parseError, line);
              }
            }
          }
        }

        // Process any remaining buffer content
        if (buffer.trim() && buffer.trim().startsWith('data: ')) {
          try {
            const jsonPayload = buffer.trim().substring(6);
            const parsed = JSON.parse(jsonPayload);
            if (parsed.answer) {
              if (isFirstChunk) {
                setIsBotTyping(false);
                isFirstChunk = false;
              }
              setMessages(prev => prev.map(msg => 
                msg.id === botMessageId 
                  ? { ...msg, text: msg.text + parsed.answer }
                  : msg
              ));
            }
          } catch (parseError) {
            // Ignore incomplete chunks at the very end
          }
        }
        
        // After stream is done, if it's a new window, refresh windows list
        const isNewWindow = !chatWindows.some(w => w.chat_window_id === chatWindowId);
        if (isNewWindow) fetchChatWindows();
      } else {
        setIsBotTyping(false);
        const data = await response.json();
        setMessages(prev => [...prev, {
          id: Date.now(),
          text: data.answer || "No response received.",
          sender: 'bot',
          isIncognito
        }]);
        
        // Refresh windows list if it's a new window
        const isNewWindow = !chatWindows.some(w => w.chat_window_id === chatWindowId);
        if (isNewWindow) fetchChatWindows();
      }

    } catch (err) {
      setIsBotTyping(false);
      setMessages(prev => [...prev, {
        id: Date.now(),
        text: "Error: Could not connect to server.",
        sender: 'bot',
        isIncognito
      }]);
    }
  };
  const handleThemeChange = async (newTheme) => {
    setThemeMode(newTheme);
    localStorage.setItem('themeMode', newTheme);
    if (isLoggedIn) {
      try {
        const response = await fetch('/login/user-profile', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('access_token')}`
          },
          body: JSON.stringify({ theme: newTheme })
        });
        if (response.status === 401) {
          performLogout();
        }
      } catch (error) {
        console.error("Failed to save theme preference:", error);
      }
    }
  };

  const handleStreamChange = async (newStreamPref) => {
    setIsStream(newStreamPref);
    localStorage.setItem('stream_preference', newStreamPref);
    if (isLoggedIn) {
      try {
        const response = await fetch('/login/user-profile', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('access_token')}`
          },
          body: JSON.stringify({ stream_preference: newStreamPref })
        });
        if (response.status === 401) {
          performLogout();
        }
      } catch (error) {
        console.error("Failed to save stream preference:", error);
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
          iconColor: "text-zinc-200",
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
          iconColor: "text-gray-800",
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
          iconColor: "text-white",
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
          iconColor: "text-green-600",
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
    <div className={`min-h-screen ${theme.bg} bg-gradient-to-br ${theme.gradient} flex transition-colors duration-500`}>
      {/* Sidebar - Collapsible */}
      <div className={`h-screen transition-all duration-300 border-r ${theme.border} ${theme.glassOpaque} backdrop-blur-3xl flex flex-col z-30 overflow-hidden ${isSidebarOpen ? 'w-64 sm:w-72' : 'w-0'}`}>
        <div className="p-4 border-b border-white/10 flex items-center justify-between">
          <h2 className={`text-sm font-bold tracking-widest ${theme.textPrimary}`}>HISTORY</h2>
          <div className="flex items-center space-x-2">
            <button 
              onClick={deleteAllHistory}
              className={`p-1.5 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-colors`}
              title="Delete All History"
            >
              <Trash2 size={18} />
            </button>
            <button 
              onClick={handleNewChat}
              className={`p-1.5 rounded-lg ${theme.accentBg} ${theme.textPrimary} hover:scale-105 transition-transform`}
              title="New Chat"
            >
              <Plus size={18} />
            </button>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
          {chatWindows.length === 0 && (
            <div className={`p-4 text-center ${theme.textSecondary} text-xs italic`}>
              No history yet. Start chatting!
            </div>
          )}
          {chatWindows.map((win) => (
            <div key={win.chat_window_id} className="relative group">
              {editingWindowId === win.chat_window_id ? (
                <div className={`flex items-center space-x-2 px-3 py-2 rounded-xl ${theme.accentBg}`}>
                  <input
                    autoFocus
                    value={tempTitle}
                    onChange={(e) => setTempTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitRename(win.chat_window_id);
                      if (e.key === 'Escape') setEditingWindowId(null);
                    }}
                    onBlur={() => submitRename(win.chat_window_id)}
                    className={`bg-transparent border-none outline-none text-xs font-semibold ${theme.textPrimary} w-full`}
                  />
                  <button onClick={() => submitRename(win.chat_window_id)} className={theme.textPrimary}>
                    <Check size={14} />
                  </button>
                </div>
              ) : (
                <button
                  onContextMenu={(e) => handleContextMenu(e, win.chat_window_id)}
                  onClick={() => switchChatWindow(win.chat_window_id)}
                  className={`w-full flex items-center space-x-3 px-3 py-3 rounded-xl transition-all duration-200 ${
                    chatWindowId === win.chat_window_id 
                      ? `${theme.accentBg} ${theme.textPrimary} shadow-sm` 
                      : `hover:${theme.accentBg}/50 ${theme.textSecondary} hover:${theme.textPrimary}`
                  }`}
                >
                  <MessageSquare size={16} className="shrink-0 opacity-70" />
                  <span className="text-xs font-semibold truncate text-left flex-1">
                    {win.chat_window_title}
                  </span>
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-white/10">
          <div className={`flex items-center space-x-3 p-2 rounded-xl ${theme.glass} border ${theme.border}`}>
            <div className={`w-8 h-8 rounded-full ${theme.accentBg} flex items-center justify-center ${theme.textPrimary} font-bold text-xs shadow-inner`}>
              {localStorage.getItem('username')?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="overflow-hidden">
              <p className={`text-xs font-bold ${theme.textPrimary} truncate`}>{localStorage.getItem('username') || 'User'}</p>
              <p className={`text-[10px] ${theme.textSecondary} truncate uppercase tracking-tighter`}>Active Session</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 h-screen flex flex-col relative overflow-hidden">
        {/* Header - Slimmer */}
        <div className={`px-4 py-2 sm:px-6 sm:py-3 border-b ${theme.border} flex justify-between items-center ${theme.glassOpaque} backdrop-blur-xl relative z-20 transition-all`}>
          <div className="flex items-center space-x-3">
            <button 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className={`p-2 rounded-lg ${theme.glass} border ${theme.border} ${theme.textPrimary} hover:bg-black/5 transition-colors mr-1`}
              title="Toggle Sidebar"
            >
              <PanelLeft size={18} />
            </button>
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

                {/* 3. Stream Toggle */}
                <button 
                  onClick={() => handleStreamChange(!isStream)}
                  className={`w-full flex items-center justify-between px-3 py-3 rounded-xl hover:${theme.accentBg} ${theme.textPrimary} transition-colors mb-1.5 group`}
                >
                  <div className="flex items-center space-x-3">
                    <Activity size={18}/>
                    <span className="text-sm font-semibold tracking-wide">Stream</span>
                  </div>
                  {/* Toggle Switch UI with smooth animation */}
                  <div className={`w-10 h-5 rounded-full relative transition-colors duration-300 ${isStream ? (isDark ? 'bg-zinc-500' : 'bg-gray-800') : 'bg-gray-300 dark:bg-gray-700'}`}>
                    <div className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-300 ease-spring ${isStream ? 'translate-x-5' : 'translate-x-0'}`}></div>
                  </div>
                </button>

                <div className={`h-px w-full ${theme.border} my-2`}></div>

                {/* 4. Logout */}
                <button 
                  onClick={performLogout}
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
                <div className="text-sm sm:text-base drop-shadow-sm leading-relaxed">
                  <ReactMarkdown
                    components={{
                    p: ({node, ...props}) => <p className="mb-2 last:mb-0 whitespace-pre-wrap" {...props} />,
                    ul: ({node, ...props}) => <ul className="list-disc ml-6 mb-2" {...props} />,
                    ol: ({node, ...props}) => <ol className="list-decimal ml-6 mb-2" {...props} />,
                    li: ({node, ...props}) => <li className="mb-1" {...props} />,
                    strong: ({node, ...props}) => <strong className="font-bold" {...props} />,
                    em: ({node, ...props}) => <em className="italic" {...props} />,
                    h1: ({node, ...props}) => <h1 className="text-xl font-bold mb-2 mt-4" {...props} />,
                    h2: ({node, ...props}) => <h2 className="text-lg font-bold mb-2 mt-3" {...props} />,
                    h3: ({node, ...props}) => <h3 className="text-md font-bold mb-2 mt-2" {...props} />,
                    code: ({node, inline, className, children, ...props}) => {
                      const match = /language-(\w+)/.exec(className || '')
                      return inline 
                        ? <code className="bg-black/20 rounded px-1.5 py-0.5 font-mono text-sm" {...props}>{children}</code>
                        : <pre className="bg-black/20 rounded p-3 mb-2 overflow-x-auto"><code className={`font-mono text-sm ${className || ''}`} {...props}>{children}</code></pre>
                    }
                  }}
                >
                  {msg.text}
                </ReactMarkdown>
                </div>
              </div>
            </div>
          ))}
          {isBotTyping && (
            <div className="flex justify-start">
                <div 
                    className={`max-w-[85%] sm:max-w-[75%] p-3 sm:p-4 rounded-2xl backdrop-blur-xl border shadow-lg transition-colors duration-300 ${theme.botBubble} rounded-tl-sm`}
                >
                    <div className="bouncing-loader">
                        <div style={{ backgroundColor: isDark ? theme.textSecondary : theme.accent }}></div>
                        <div style={{ backgroundColor: isDark ? theme.textSecondary : theme.accent }}></div>
                        <div style={{ backgroundColor: isDark ? theme.textSecondary : theme.accent }}></div>
                        <div style={{ backgroundColor: isDark ? theme.textSecondary : theme.accent }}></div>
                    </div>
                </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area - Slimmer */}
        <div className={`p-2 sm:p-3 border-t ${theme.border} ${theme.glassOpaque} backdrop-blur-2xl relative z-10 transition-colors`}>
          <form onSubmit={handleSendMessage} className="relative flex items-end w-full shadow-inner rounded-xl">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".txt,.pdf"
              className="hidden"
            />
            <span className={`absolute left-3 bottom-3 sm:bottom-3.5 font-bold ${theme.accent} opacity-100 z-10`}>&gt;</span>
            <textarea 
              ref={textareaRef}
              value={inputMessage}
              onChange={(e) => {
                setInputMessage(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = e.target.value ? `${Math.min(e.target.scrollHeight, 150)}px` : 'auto';
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (inputMessage.trim()) {
                    handleSendMessage(e);
                  }
                }
              }}
              placeholder="Enter command..." 
              rows={1}
              className={`w-full ${theme.inputBg} ${theme.textPrimary} border ${theme.border} rounded-xl py-2.5 sm:py-3 pl-8 pr-[14rem] focus:outline-none focus:ring-1 focus:ring-${isIncognito ? 'zinc' : 'green'}-500/50 transition-all duration-300 backdrop-blur-md placeholder:opacity-40 shadow-sm text-sm sm:text-base resize-none overflow-y-auto leading-normal`}
              style={{ maxHeight: '150px' }}
            />
            
            <div className="absolute right-1.5 bottom-1.5 sm:bottom-2 flex items-center space-x-1 sm:space-x-2">
               <div className="relative">
                <button
                    ref={paperclipButtonRef}
                    type="button"
                    onClick={() => setIsFileUploadPopupOpen(true)}
                    className={`p-1.5 sm:p-2 rounded-lg ${theme.buttonBg} transition-all duration-300 border border-white/10 shadow-sm`}
                    title="Upload File"
                >
                    <Paperclip size={18} />
                </button>
                {isFileUploadPopupOpen && (
                    <div ref={uploadPopupRef} className={`absolute bottom-full right-0 mb-2 w-48 rounded-xl ${theme.glassOpaque} backdrop-blur-2xl border ${theme.border} shadow-2xl p-2 animate-in fade-in zoom-in-95 duration-150`}>
                        <button
                            onClick={triggerFileInput}
                            className={`w-full flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-semibold ${theme.textSecondary} hover:${theme.accentBg} hover:${theme.textPrimary} transition-colors`}
                        >
                            <Monitor size={16} />
                            <span>Upload from PC</span>
                        </button>
                        <button
                            onClick={() => {
                                alert('This feature is not yet implemented.');
                                setIsFileUploadPopupOpen(false);
                            }}
                            className={`w-full flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-semibold ${theme.textSecondary} hover:${theme.accentBg} hover:${theme.textPrimary} transition-colors`}
                        >
                            <Paperclip size={16} />
                            <span>Somewhere else</span>
                        </button>
                    </div>
                )}
            </div>
              <select
                value={selectedModel}
                onChange={handleModelChange}
                className={`${theme.buttonBg} text-[10px] sm:text-xs py-1.5 px-2 sm:px-3 rounded-lg border border-white/10 outline-none appearance-none focus:ring-1 focus:ring-white/30 truncate cursor-pointer shadow-sm font-semibold tracking-wide w-[87px] h-8 sm:h-9`}
                title="Select Model"
              >
                {availableModels.length === 0 && <option value={selectedModel}>{selectedModel.split(':')[0].charAt(0).toUpperCase() + selectedModel.split(':')[0].slice(1).toLowerCase()}</option>}
                {availableModels.map(m => (
                  <option key={m.raw_name} value={m.raw_name}>{m.display_name}</option>
                ))}
              </select>
              
              <button 
                type="submit" 
                className={`p-1.5 sm:p-2 rounded-lg ${theme.buttonBg} transition-all duration-300 border border-white/10 shadow-sm`}
                disabled={!inputMessage.trim()}
              >
                <Send size={18} />
              </button>
            </div>
          </form>
        </div>
        
      </div>

      {/* Context Menu Portal */}
      {contextMenu.visible && (
        <ContextMenu 
          x={contextMenu.x} 
          y={contextMenu.y} 
          onRename={() => {
            const win = chatWindows.find(w => w.chat_window_id === contextMenu.windowId);
            if (win) startRename(win.chat_window_id, win.chat_window_title);
          }}
          onDelete={() => {
            if (window.confirm("Delete this chat window and all its messages?")) {
              deleteWindow(contextMenu.windowId);
            }
          }}
          theme={theme}
        />
      )}
    </div>
  );
}

// Helper Context Menu component
const ContextMenu = ({ x, y, onRename, onDelete, theme }) => (
  <div 
    className={`fixed z-[100] w-32 rounded-xl ${theme.glassOpaque} backdrop-blur-2xl border ${theme.border} shadow-2xl p-1 animate-in fade-in zoom-in duration-150`}
    style={{ left: x, top: y }}
    onClick={(e) => e.stopPropagation()}
  >
    <button 
      onClick={onRename}
      className={`w-full flex items-center space-x-2 px-3 py-2 rounded-lg text-xs font-semibold ${theme.textSecondary} hover:${theme.accentBg} hover:${theme.textPrimary} transition-colors`}
    >
      <Edit2 size={14} />
      <span>Rename</span>
    </button>
    <button 
      onClick={onDelete}
      className="w-full flex items-center space-x-2 px-3 py-2 rounded-lg text-xs font-semibold text-red-500 hover:bg-red-500/10 transition-colors"
    >
      <Trash2 size={14} />
      <span>Delete</span>
    </button>
  </div>
);

export default App;