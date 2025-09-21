import React, { useState, useRef, useEffect } from 'react';
import { Terminal as TerminalIcon, Send, Brain, Command, MessageSquare } from 'lucide-react';

interface CommandEntry {
  id: string;
  originalInput: string;
  command: string;
  output: string;
  timestamp: Date;
  isError: boolean;
  mode: 'manual' | 'natural_language';
  convertedCommand?: string;
}

const Terminal: React.FC = () => {
  const [currentInput, setCurrentInput] = useState('');
  const [commandHistory, setCommandHistory] = useState<CommandEntry[]>([]);
  const [sessionHistory, setSessionHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isExecuting, setIsExecuting] = useState(false);
  const [isConnected, setIsConnected] = useState(true);
  const [activeMode, setActiveMode] = useState<'manual' | 'natural_language'>('manual');
  const terminalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load session history and check backend
  useEffect(() => {
    const savedHistory = sessionStorage.getItem('terminal-command-history');
    if (savedHistory) {
      try {
        setSessionHistory(JSON.parse(savedHistory));
      } catch {}
    }
    checkBackendHealth();
  }, []);

  useEffect(() => {
    if (sessionHistory.length > 0) {
      sessionStorage.setItem('terminal-command-history', JSON.stringify(sessionHistory));
    }
  }, [sessionHistory]);

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [commandHistory]);

  const checkBackendHealth = async () => {
    try {
      const res = await fetch('http://localhost:5000/health');
      if (res.ok) {
        const data = await res.json();
        setIsConnected(true);
        console.log('Backend health:', data);
      } else {
        setIsConnected(false);
      }
    } catch {
      setIsConnected(false);
    }
  };

  const handleModeChange = (mode: 'manual' | 'natural_language') => {
    setActiveMode(mode);
    if (inputRef.current) inputRef.current.focus();
  };

  const handleTerminalClick = () => {
    if (inputRef.current) inputRef.current.focus();
  };

  const executeCommand = async (input: string, mode: 'manual' | 'natural_language') => {
    if (!input.trim()) return;

    setIsExecuting(true);

    const commandEntry: CommandEntry = {
      id: Date.now().toString(),
      originalInput: input,
      command: input,
      output: '',
      timestamp: new Date(),
      isError: false,
      mode,
    };

    setCommandHistory(prev => [...prev, commandEntry]);

    setSessionHistory(prev => [...prev.slice(-99), input]);
    setHistoryIndex(-1);

    try {
      const endpoint = mode === 'manual' ? '/execute' : '/natural-language';
      const payload = mode === 'manual' ? { cmd: input } : { query: input };

      const response = await fetch(`http://localhost:5000${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const result = await response.json();

      setCommandHistory(prev =>
        prev.map(entry =>
          entry.id === commandEntry.id
            ? {
                ...entry,
                originalInput: result.original_query || result.command || input,
                command: result.command || input,
                convertedCommand: result.converted_command,
                output: result.output || 'Command executed successfully',
                isError: !result.success,
                mode: result.mode || mode,
              }
            : entry
        )
      );
      setIsConnected(true);
    } catch (error) {
      setCommandHistory(prev =>
        prev.map(entry =>
          entry.id === commandEntry.id
            ? {
                ...entry,
                output: `Error: ${error instanceof Error ? error.message : 'Failed to execute'}`,
                isError: true,
              }
            : entry
        )
      );
      setIsConnected(false);
      console.error(error);
    } finally {
      setIsExecuting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentInput.trim() && !isExecuting) {
      executeCommand(currentInput, activeMode);
      setCurrentInput('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (sessionHistory.length > 0) {
        const newIndex = historyIndex === -1 ? sessionHistory.length - 1 : Math.max(0, historyIndex - 1);
        setHistoryIndex(newIndex);
        setCurrentInput(sessionHistory[newIndex]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex >= 0) {
        const newIndex = historyIndex + 1;
        if (newIndex >= sessionHistory.length) {
          setHistoryIndex(-1);
          setCurrentInput('');
        } else {
          setHistoryIndex(newIndex);
          setCurrentInput(sessionHistory[newIndex]);
        }
      }
    } else if (e.key === 'Enter') {
      handleSubmit(e);
    }
  };

  const clearTerminal = () => setCommandHistory([]);
  const clearHistory = () => {
    setSessionHistory([]);
    sessionStorage.removeItem('terminal-command-history');
    setHistoryIndex(-1);
  };

  return (
    <div className="flex flex-col h-screen bg-gray-900 text-green-400 font-mono">
      {/* Header */}
      <div className="flex items-center justify-between bg-gray-800 px-4 py-2 border-b border-gray-700">
        <div className="flex items-center space-x-2">
          <TerminalIcon size={20} />
          <span className="font-semibold">Terminal</span>
        </div>
        <div className="flex items-center space-x-4">
          <button onClick={clearTerminal} className="text-xs text-gray-400 hover:text-white">Clear</button>
          <button onClick={clearHistory} className="text-xs text-gray-400 hover:text-white">History</button>
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
            <span className="text-sm text-gray-400">{isConnected ? 'Connected' : 'Disconnected'}</span>
          </div>
        </div>
      </div>

      {/* Mode Buttons */}
      <div className="bg-gray-800 px-4 py-2 border-b border-gray-700 flex space-x-2">
        <button
          onClick={() => handleModeChange('manual')}
          className={`flex items-center space-x-1 px-3 py-1 rounded text-sm ${
            activeMode === 'manual' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
        >
          <Command size={14} /> <span>Manual</span>
        </button>

        <button
          onClick={() => handleModeChange('natural_language')}
          className={`flex items-center space-x-1 px-3 py-1 rounded text-sm ${
            activeMode === 'natural_language' ? 'bg-purple-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
        >
          <MessageSquare size={14} /> <span>AI</span>
        </button>
      </div>

      {/* Terminal Output */}
      <div ref={terminalRef} className="flex-1 overflow-y-auto p-4 cursor-text" onClick={handleTerminalClick}>
        {commandHistory.length === 0 && isConnected && (
          <div className="text-gray-500 mb-4">Terminal ready. Type commands or use AI mode.</div>
        )}

        {commandHistory.map(entry => (
          <div key={entry.id} className="mb-3">
            <div className="flex items-center space-x-2">
              <span className="text-blue-400">$</span>
              <span className="text-white">{entry.originalInput}</span>
              <div className={`flex items-center space-x-1 text-xs px-2 py-1 rounded ${entry.mode === 'natural_language' ? 'bg-purple-600' : 'bg-blue-600'}`}>
                {entry.mode === 'natural_language' ? <Brain size={10} /> : <Command size={10} />}
                <span>{entry.mode === 'natural_language' ? 'AI' : 'CMD'}</span>
              </div>
              <span className="text-xs text-gray-500">{entry.timestamp.toLocaleTimeString()}</span>
            </div>
            {entry.mode === 'natural_language' && entry.convertedCommand && (
              <div className="flex items-center space-x-2 mt-1 text-purple-300">
                <Command size={12} />
                <span className="text-sm">→ {entry.convertedCommand}</span>
              </div>
            )}
            {entry.output && (
              <div className={`mt-1 pl-4 whitespace-pre-wrap ${entry.isError ? 'text-red-400' : 'text-green-300'}`}>
                {entry.output}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="bg-gray-800 p-4 border-t border-gray-700 flex flex-col">
        <div className="flex items-center space-x-2">
          <span className="text-blue-400">$</span>
          <input
            ref={inputRef}
            type="text"
            value={currentInput}
            onChange={e => setCurrentInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isExecuting}
            placeholder={activeMode === 'natural_language' ? "Ask in natural language..." : "Enter terminal command..."}
            className="flex-1 bg-transparent text-white outline-none placeholder-gray-500"
            autoFocus
          />
          <button
            type="submit"
            disabled={isExecuting || !currentInput.trim()}
            className={`p-2 rounded transition-colors ${isExecuting || !currentInput.trim() ? 'text-gray-500 cursor-not-allowed' : 'text-green-400 hover:text-green-300 hover:bg-gray-700'}`}
          >
            <Send size={16} />
          </button>
        </div>
        <div className="flex justify-between items-center mt-2 text-xs text-gray-500">
          {!isConnected && <span className="text-red-400">Backend disconnected</span>}
          {sessionHistory.length > 0 && <span>{sessionHistory.length} commands in history</span>}
        </div>
      </form>
    </div>
  );
};

export default Terminal;
