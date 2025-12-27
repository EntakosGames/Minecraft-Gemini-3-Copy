import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, X, MessageSquare, BrainCircuit } from 'lucide-react';
import { sendMessageToGemini } from '../services/geminiService';
import { ChatMessage } from '../types';

interface ChatInterfaceProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChatInterface: React.FC<ChatInterfaceProps> = ({ isOpen, onClose }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'model', text: 'Hello! I am your Minecraft building assistant. Ask me anything about designs or how to build something!' }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMsg: ChatMessage = { role: 'user', text: input };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    // Construct history for the model
    const history = messages.map(m => ({
      role: m.role,
      parts: [{ text: m.text }]
    }));

    // Add instructions to be helpful about the game
    const contextPrompt = `You are an expert Minecraft assistant helping a user in a creative voxel sandbox. 
    The user is asking: "${userMsg.text}". 
    Provide a clear, step-by-step guide or creative advice.
    If the question is complex, use your thinking process to break it down.`;

    const responseText = await sendMessageToGemini(contextPrompt, history);

    setMessages(prev => [...prev, { role: 'model', text: responseText, isThinking: false }]);
    setLoading(false);
  };

  if (!isOpen) return null;

  return (
    <div className="absolute bottom-20 right-4 w-96 h-[500px] bg-gray-900/90 backdrop-blur-md rounded-xl border border-gray-700 shadow-2xl flex flex-col overflow-hidden text-white z-50">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-700 bg-gray-800/50">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-yellow-400" />
          <h3 className="font-bold text-lg">AI Architect</h3>
        </div>
        <button onClick={onClose} className="hover:bg-gray-700 p-1 rounded">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div 
              className={`max-w-[85%] rounded-lg p-3 text-sm ${
                msg.role === 'user' 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-gray-700 text-gray-100'
              }`}
            >
              {msg.isThinking && (
                 <div className="flex items-center gap-1 mb-2 text-xs text-yellow-300 font-mono">
                   <BrainCircuit className="w-3 h-3" /> Thinking...
                 </div>
              )}
              <div className="whitespace-pre-wrap">{msg.text}</div>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
             <div className="bg-gray-700 rounded-lg p-3 flex items-center gap-2">
                <BrainCircuit className="w-4 h-4 text-purple-400 animate-pulse" />
                <span className="text-xs text-gray-300">Architect is thinking deeply...</span>
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 bg-gray-800/50 border-t border-gray-700 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Ask for building ideas..."
          className="flex-1 bg-gray-900 border border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
        />
        <button 
          onClick={handleSend}
          disabled={loading}
          className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 rounded-lg p-2 transition-colors"
        >
          <Send className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
