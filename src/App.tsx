/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Send, 
  Bot, 
  User, 
  Briefcase, 
  Search, 
  Database,
  Loader2,
  Sparkles,
  CheckCircle2,
  Activity,
  MoreHorizontal,
  Download,
  FileSpreadsheet,
  FileText,
  CheckSquare,
  Square,
  MinusSquare,
  ChevronDown,
  Check,
  RotateCcw,
  X
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { cn } from '@/lib/utils';
import { sendMessageToAgentStream, ChatMessage, ToolCall, MOCK_DB, AgentStep } from '@/services/gemini';
import { ThemeToggle } from '@/components/ThemeToggle';

// --- Components ---

const Sidebar = ({ 
  activeTab, 
  setActiveTab,
  theme,
  toggleTheme
}: { 
  activeTab: string; 
  setActiveTab: (t: string) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}) => {
  const menuItems = [
    { id: 'chat', label: 'Agent Chat', icon: Bot },
    { id: 'dashboards', label: 'Dashboards', icon: Activity },
    { id: 'reports', label: 'Reports', icon: Search },
    { id: 'orders', label: 'Orders', icon: Database },
    { id: 'reviews', label: 'Reviews', icon: Briefcase },
  ];

  return (
    <div className="hidden md:flex w-[280px] flex-col h-screen pt-8 pb-6 pl-8 pr-4 border-r border-black/5 dark:border-white/10 bg-transparent shrink-0">
      <div className="mb-10 px-6 flex items-center">
        <button onClick={() => window.location.reload()} className="text-2xl font-bold text-black dark:text-white tracking-tight text-left hover:opacity-70 transition-opacity">
          Retail Agent Dashboard
        </button>
      </div>
      
      <nav className="flex-1 space-y-1.5 pr-2">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-full text-[14px] font-medium transition-all cursor-pointer",
              activeTab === item.id 
                ? "bg-black text-white dark:bg-white dark:text-black shadow-sm" 
                : "text-zinc-500 dark:text-zinc-400 hover:bg-black/[0.04] dark:hover:bg-white/10 hover:text-black dark:hover:text-white"
            )}
          >
            <item.icon size={16} strokeWidth={activeTab === item.id ? 2.5 : 2} />
            {item.label}
          </button>
        ))}
      </nav>

      <div className="pt-4 pr-2 border-t border-black/5 dark:border-white/10">
        <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
      </div>
    </div>
  );
};

const AgentStepBlock = ({ step }: { step: AgentStep }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "p-4 rounded-3xl transition-all",
        step.status === 'streaming' 
          ? "bg-white dark:bg-zinc-800 shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/5 dark:border-white/10" 
          : "bg-zinc-50 dark:bg-zinc-800/60 border border-black/[0.02] dark:border-white/5"
      )}
    >
      <div className="flex items-center gap-3 mb-2">
        <div className={cn(
          "w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-white dark:bg-zinc-700 shadow-sm border border-black/5 dark:border-white/10 text-zinc-500 dark:text-zinc-300"
        )}>
          {step.type === 'tool' ? <Database size={12} /> : <Bot size={12} />}
        </div>
        <span className="font-semibold text-[13px] text-zinc-800 dark:text-zinc-200 truncate">
          {step.type === 'tool' ? `Tool Call: ${step.toolName}` : 'Thinking'}
        </span>
        {step.status === 'streaming' && <Loader2 size={12} className="animate-spin text-zinc-400 dark:text-zinc-500 ml-auto shrink-0" />}
        {step.status === 'completed' && (
          <div className="flex items-center gap-2 ml-auto shrink-0">
            {step.latencyMs !== undefined && (
              <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium">
                {(step.latencyMs / 1000).toFixed(2)}s
              </span>
            )}
            <div className="text-emerald-500 dark:text-emerald-400">
              <CheckCircle2 size={14} />
            </div>
          </div>
        )}
      </div>
      
      {step.type === 'tool' && step.toolArgs && (
        <pre className="text-[10px] bg-white dark:bg-zinc-900 text-zinc-500 dark:text-zinc-300 p-3 rounded-2xl overflow-x-auto mt-3 font-mono whitespace-pre-wrap border border-black/[0.04] dark:border-white/10">
          {JSON.stringify(step.toolArgs, null, 2)}
        </pre>
      )}
      
      {step.type === 'text' && step.content && (
        <div className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-2 line-clamp-2 leading-relaxed">"{step.content}"</div>
      )}

      {step.result && (
        <div className="mt-4 pt-3 border-t border-black/[0.04] dark:border-white/10 flex flex-col gap-1 text-[11px]">
          <span className="font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider text-[9px]">Result</span> 
          <span className="text-zinc-700 dark:text-zinc-300 truncate font-medium">{step.result.message || 'Success'}</span>
        </div>
      )}
    </motion.div>
  );
};

const ChatInterface = ({ 
  history, 
  onSendMessage, 
  isProcessing,
  currentTool,
  agentSteps,
  streamingText,
  setActiveTab
}: { 
  history: ChatMessage[], 
  onSendMessage: (msg: string) => void,
  isProcessing: boolean,
  currentTool: ToolCall | null,
  agentSteps: AgentStep[],
  streamingText: string,
  setActiveTab: (tab: string) => void
}) => {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const leftScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history, isProcessing, currentTool, streamingText]);

  useEffect(() => {
    if (leftScrollRef.current) {
      leftScrollRef.current.scrollTop = leftScrollRef.current.scrollHeight;
    }
  }, [agentSteps]);

  const isGeneratingReport = agentSteps.some(s => s.type === 'tool' && s.toolName === 'generate_yearly_report');
  const isGeneratingDashboard = agentSteps.some(s => s.type === 'tool' && s.toolName === 'create_operations_dashboard');
  const isGeneratingWidget = isGeneratingReport || isGeneratingDashboard;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isProcessing) return;
    onSendMessage(input);
    setInput("");
  };

  return (
    <div className="flex flex-col md:flex-row-reverse h-auto md:h-full w-full gap-4 md:gap-6">
      {/* Right side: Process & Agent Steps */}
      <div className="min-h-[300px] flex-1 md:min-h-0 md:flex-initial w-full md:w-[60%] flex flex-col rounded-[32px] bg-white dark:bg-zinc-900 border border-black/[0.04] dark:border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.02)] dark:shadow-none overflow-hidden relative">
        <header className="h-[60px] md:h-[72px] flex items-center px-4 md:px-8 bg-white dark:bg-zinc-900 shrink-0 border-b border-black/[0.04] dark:border-white/10">
          <h2 className="font-semibold text-zinc-900 dark:text-zinc-100 text-[15px] flex items-center gap-3">
            {isProcessing ? (
              <Loader2 className="text-zinc-400 dark:text-zinc-500 animate-spin" size={16} />
            ) : (
              <div className="w-8 h-8 rounded-full bg-zinc-50 dark:bg-zinc-800 flex items-center justify-center border border-black/5 dark:border-white/10">
                <Activity className="text-zinc-600 dark:text-zinc-300" size={14} />
              </div>
            )}
            Execution Trace
          </h2>
        </header>
        <div className="flex-1 overflow-y-auto px-4 md:px-8 pb-4 md:pb-8 pt-4 md:pt-6 space-y-4" ref={leftScrollRef}>
          {agentSteps.length === 0 && !isProcessing && (
             <div className="text-zinc-400 dark:text-zinc-500 text-sm font-medium mt-10 text-center">Start a task to see agent steps here.</div>
          )}
          {agentSteps.map((step) => (
            <AgentStepBlock key={step.id} step={step} />
          ))}
        </div>
      </div>

      {/* Left side: Chat */}
      <div className="min-h-[450px] flex-1 md:min-h-0 md:flex-initial w-full md:w-[40%] flex flex-col rounded-[32px] bg-white dark:bg-zinc-900 border border-black/[0.04] dark:border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.02)] dark:shadow-none overflow-hidden relative">
        {/* Header */}
        <header className="h-[60px] md:h-[72px] flex items-center px-4 md:px-8 justify-between shrink-0 border-b border-black/[0.04] dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-zinc-50 dark:bg-zinc-800 flex items-center justify-center border border-black/5 dark:border-white/10">
              <Bot className="text-zinc-600 dark:text-zinc-300" size={14} />
            </div>
            <h2 className="font-semibold text-zinc-900 dark:text-zinc-100 text-[15px]">Virtual Assistant</h2>
          </div>
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 md:px-8 py-4 md:py-8 space-y-6" ref={scrollRef}>
          {history.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-zinc-400 dark:text-zinc-500 space-y-6">
              <div className="w-16 h-16 bg-white dark:bg-zinc-800 shadow-sm border border-black/5 dark:border-white/10 rounded-full flex items-center justify-center">
                <Bot size={32} className="text-zinc-300 dark:text-zinc-500" />
              </div>
              <p className="font-medium text-zinc-500 dark:text-zinc-400">How can I help you today?</p>
              <div className="flex flex-wrap justify-center gap-3 w-full max-w-md">
                <button onClick={() => onSendMessage("Write a report about sales in São Paulo in 2017.")} className="px-5 py-2.5 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 rounded-full transition-all border border-black/5 dark:border-white/10 text-zinc-600 dark:text-zinc-300 font-medium text-[13px] cursor-pointer">
                Write a report about sales in São Paulo in 2017
                </button>
                <button onClick={() => onSendMessage("Create a dashboard about our key markets")} className="px-5 py-2.5 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 rounded-full transition-all border border-black/5 dark:border-white/10 text-zinc-600 dark:text-zinc-300 font-medium text-[13px] cursor-pointer">
                Create a dashboard about our key markets
                </button>
                <button onClick={() => onSendMessage("Find the latest 1-star review and refund the order")} className="px-5 py-2.5 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 rounded-full transition-all border border-black/5 dark:border-white/10 text-zinc-600 dark:text-zinc-300 font-medium text-[13px] cursor-pointer">
                Find latest 1-star review & refund 
                </button>
              </div>
            </div>
          )}

          {history.map((msg, idx) => (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              key={idx} 
              className={cn(
                "flex gap-4 max-w-full",
                msg.role === 'user' ? "ml-auto flex-row-reverse" : ""
              )}
            >
              <div className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-auto mb-1",
                msg.role === 'user' ? "bg-black text-white dark:bg-zinc-100 dark:text-zinc-900" : "bg-white dark:bg-zinc-800 border border-black/5 dark:border-white/10 text-zinc-900 dark:text-zinc-100 shadow-sm"
              )}>
                {msg.role === 'user' ? <User size={14} /> : <Bot size={14} />}
              </div>
              
              <div className={cn(
                "rounded-3xl text-[14px] leading-relaxed max-w-[85%] font-medium",
                msg.role === 'user' 
                  ? "p-5 bg-black text-white dark:bg-zinc-100 dark:text-zinc-900 rounded-br-[8px]" 
                  : msg.hasReport || msg.hasDashboard 
                    ? "p-0" 
                    : "p-5 bg-white dark:bg-zinc-800 rounded-bl-[8px] text-zinc-800 dark:text-zinc-100 border border-black/[0.04] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] dark:shadow-none"
              )}>
                {msg.role === 'model' && (msg.hasReport || msg.hasDashboard) ? (
                  <div className="flex flex-col gap-3 min-w-[200px]">
                    <div className="p-4 bg-white dark:bg-zinc-800 border border-black/5 dark:border-white/10 rounded-3xl rounded-bl-[8px] shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col gap-3">
                      <span className="font-medium text-[14px] text-zinc-800 dark:text-zinc-100">
                        {msg.hasReport && msg.hasDashboard ? 'Report & Dashboard ready' : msg.hasReport ? 'Report now ready' : 'Dashboard now ready'}
                      </span>
                      {msg.latencyMs && (
                        <div className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 text-[11px] font-medium">
                          <Activity size={12} className="text-emerald-500 dark:text-emerald-400" /> Latency {(msg.latencyMs / 1000).toFixed(2)}s
                        </div>
                      )}
                    </div>
                    
                    <div className="flex flex-wrap gap-2">
                      {msg.hasReport && (
                        <button 
                          onClick={() => setActiveTab('reports')}
                          className="bg-black text-white dark:bg-white dark:text-black px-6 py-3 rounded-full font-medium w-max hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors text-[13px] shadow-sm flex items-center gap-2 cursor-pointer"
                        >
                          go to reports &rarr;
                        </button>
                      )}
                      {msg.hasDashboard && (
                        <button 
                          onClick={() => setActiveTab('dashboards')}
                          className="bg-black text-white dark:bg-white dark:text-black px-6 py-3 rounded-full font-medium w-max hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors text-[13px] shadow-sm flex items-center gap-2 cursor-pointer"
                        >
                          go to dashboards &rarr;
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className={cn("markdown-body", msg.role === 'user' ? "text-white dark:text-zinc-900" : "text-zinc-800 dark:text-zinc-100")}>
                      <ReactMarkdown>{msg.parts?.map((p: any) => p.text || "").join("") || ""}</ReactMarkdown>
                    </div>

                    {msg.role === 'model' && msg.latencyMs !== undefined && (
                      <div className="mt-4 pt-4 border-t border-black/[0.04] dark:border-white/10 flex items-center justify-end text-emerald-600 dark:text-emerald-400 text-[11px]">
                        <span className="font-mono bg-emerald-50/50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-md flex items-center gap-1.5">
                          <CheckCircle2 size={12} />
                          {(msg.latencyMs / 1000).toFixed(2)}s
                        </span>
                      </div>
                    )}
                  </>
                )}
                
                {/* Grounding Sources */}
                {msg.groundingMetadata?.groundingChunks && (
                  <div className="mt-4 pt-4 border-t border-black/[0.04] dark:border-white/10">
                    <p className="text-[10px] font-semibold text-zinc-400 dark:text-zinc-500 mb-2.5 flex items-center gap-1.5 uppercase tracking-wider">
                      <Search size={12} /> Sources
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {msg.groundingMetadata.groundingChunks.map((chunk: any, i: number) => (
                        <a 
                          key={i} 
                          href={chunk.web?.uri} 
                          target="_blank" 
                          rel="noreferrer"
                          className="text-[11px] px-3 py-1.5 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 rounded-full text-zinc-500 dark:text-zinc-300 border border-black/5 dark:border-white/10 transition-colors"
                        >
                          {chunk.web?.title || new URL(chunk.web?.uri).hostname}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          ))}
          
          {isProcessing && streamingText && !isGeneratingWidget && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex gap-4 max-w-full"
            >
              <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-auto mb-1 bg-white dark:bg-zinc-800 border border-black/5 dark:border-white/10 text-zinc-900 dark:text-zinc-100 shadow-sm">
                <Bot size={14} />
              </div>
              <div className="p-5 rounded-3xl text-[14px] leading-relaxed max-w-[85%] font-medium bg-white dark:bg-zinc-800 rounded-bl-[8px] border border-black/[0.04] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] text-zinc-800 dark:text-zinc-100 opacity-70">
                <div className="markdown-body text-zinc-800 dark:text-zinc-100">
                  <ReactMarkdown>{streamingText}</ReactMarkdown>
                </div>
              </div>
            </motion.div>
          )}

          {isProcessing && !streamingText && !isGeneratingWidget && (
            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-full bg-white dark:bg-zinc-800 border border-black/5 dark:border-white/10 text-zinc-900 dark:text-zinc-100 shadow-sm flex items-center justify-center mt-auto mb-1">
                <Bot size={14} />
              </div>
              <div className="bg-white dark:bg-zinc-800 px-5 py-4 rounded-3xl rounded-bl-[8px] shadow-[0_2px_12px_rgba(0,0,0,0.02)] border border-black/[0.04] dark:border-white/10 flex items-center gap-2">
                <div className="w-2 h-2 bg-zinc-300 dark:bg-zinc-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 bg-zinc-300 dark:bg-zinc-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 bg-zinc-300 dark:bg-zinc-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          )}

          {isProcessing && isGeneratingWidget && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex gap-4 max-w-full"
            >
              <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-auto mb-1 bg-white dark:bg-zinc-800 border border-black/5 dark:border-white/10 text-zinc-900 dark:text-zinc-100 shadow-sm">
                <Bot size={14} />
              </div>
              <div className="flex flex-col gap-3 min-w-[200px]">
                <div className="p-4 bg-white dark:bg-zinc-800 border border-black/5 dark:border-white/10 rounded-3xl rounded-bl-[8px] shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col gap-3">
                  <span className="font-medium text-[14px] text-zinc-800 dark:text-zinc-100">
                    {isGeneratingReport && isGeneratingDashboard ? 'Finalizing Report & Dashboard...' : isGeneratingReport ? 'Report now ready' : 'Dashboard now ready'}
                  </span>
                  <div className="text-zinc-400 dark:text-zinc-500 flex items-center gap-1.5 text-[11px] font-medium">
                    <Loader2 size={12} className="animate-spin" /> Finalizing...
                  </div>
                </div>
                
                <div className="flex flex-wrap gap-2">
                  {isGeneratingReport && (
                    <button 
                      disabled
                      className="bg-black/50 dark:bg-white/50 text-white dark:text-black px-6 py-3 rounded-full font-medium w-max text-[13px] shadow-sm flex items-center gap-2 cursor-not-allowed"
                    >
                      go to reports &rarr;
                    </button>
                  )}
                  {isGeneratingDashboard && (
                    <button 
                      disabled
                      className="bg-black/50 dark:bg-white/50 text-white dark:text-black px-6 py-3 rounded-full font-medium w-max text-[13px] shadow-sm flex items-center gap-2 cursor-not-allowed"
                    >
                      go to dashboards &rarr;
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </div>

        {/* Input Area */}
        <div className="p-4 md:p-6 shrink-0 bg-white dark:bg-zinc-900 border-t border-black/[0.04] dark:border-white/10">
          <form onSubmit={handleSubmit} className="relative flex items-center bg-zinc-50 dark:bg-zinc-800 rounded-full border border-black/5 dark:border-white/10 p-2 focus-within:ring-2 focus-within:ring-black/5 dark:focus-within:ring-white/20 focus-within:border-black/10 transition-all">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Write a message..."
              disabled={isProcessing}
              className="flex-1 bg-transparent px-5 py-2 outline-none placeholder:text-zinc-400 dark:placeholder:text-zinc-500 text-zinc-900 dark:text-zinc-100 text-[14px] font-medium"
            />
            <button 
              type="submit"
              disabled={!input.trim() || isProcessing}
              className="w-10 h-10 rounded-full bg-black dark:bg-white text-white dark:text-black flex items-center justify-center disabled:opacity-50 transition-colors ml-2 hover:bg-zinc-800 dark:hover:bg-zinc-200 cursor-pointer"
            >
              {isProcessing ? <Loader2 size={16} className="animate-spin text-white dark:text-black" /> : <Send size={16} className="text-white dark:text-black relative right-0.5 top-0.5" strokeWidth={2} />}
            </button>
          </form>

          {history.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2 mt-4 w-full">
              <button onClick={() => onSendMessage("Write a report about sales in São Paulo in 2017.")} className="px-4 py-2 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 rounded-full transition-all border border-black/5 dark:border-white/10 text-zinc-600 dark:text-zinc-300 font-medium text-[12px] cursor-pointer">
              Write a report about sales in São Paulo in 2017
              </button>
              <button onClick={() => onSendMessage("Create a dashboard about our key markets")} className="px-4 py-2 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 rounded-full transition-all border border-black/5 dark:border-white/10 text-zinc-600 dark:text-zinc-300 font-medium text-[12px] cursor-pointer">
                Create a dashboard about our key markets
              </button>
              <button onClick={() => onSendMessage("Find the latest 1-star review and refund the order.")} className="px-4 py-2 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 rounded-full transition-all border border-black/5 dark:border-white/10 text-zinc-600 dark:text-zinc-300 font-medium text-[12px] cursor-pointer">
              Find latest 1-star review & refund 
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const OrdersView = ({ onAction }: { onAction: (msg?: string) => void }) => {
  const [orders, setOrders] = useState([...MOCK_DB.orders]);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setOrders([...MOCK_DB.orders]);
  }, []);

  // Filter orders by order ID, customer ID/name, or city in real-time
  const filteredOrders = orders.filter((order) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase().trim();
    return (
      order.order_id.toLowerCase().includes(query) ||
      order.customer_id.toLowerCase().includes(query) ||
      order.city.toLowerCase().includes(query)
    );
  });

  const allSelected = filteredOrders.length > 0 && filteredOrders.every(o => selectedOrderIds.includes(o.order_id));
  const isSomeSelected = filteredOrders.some(o => selectedOrderIds.includes(o.order_id)) && !allSelected;

  const handleSelectAll = () => {
    if (allSelected) {
      const filteredIds = filteredOrders.map(o => o.order_id);
      setSelectedOrderIds(prev => prev.filter(id => !filteredIds.includes(id)));
    } else {
      const filteredIds = filteredOrders.map(o => o.order_id);
      setSelectedOrderIds(prev => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const handleToggleSelect = (orderId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedOrderIds(prev =>
      prev.includes(orderId) ? prev.filter(id => id !== orderId) : [...prev, orderId]
    );
  };

  const handleBatchUpdateStatus = (newStatus: string) => {
    if (selectedOrderIds.length === 0) return;

    // Update MOCK_DB reference
    MOCK_DB.orders.forEach(order => {
      if (selectedOrderIds.includes(order.order_id)) {
        order.status = newStatus;
      }
    });

    // Update local state
    setOrders([...MOCK_DB.orders]);
    setIsStatusMenuOpen(false);

    // Provide immediate visual confirmation / agent context
    onAction(`Updated status of ${selectedOrderIds.length} orders (${selectedOrderIds.join(', ')}) to "${newStatus}".`);
  };

  const handleAskAgentAboutSelected = () => {
    if (selectedOrderIds.length === 0) return;
    onAction(`Please check the status, delivery dates, and details for these selected orders: ${selectedOrderIds.join(', ')}.`);
  };

  const statusOptions = ['Delivered', 'Delayed', 'Refunded', 'In Transit', 'Processing'];

  // Calculate order statistics
  const totalOrders = orders.length;
  const statusCounts = orders.reduce((acc, order) => {
    acc[order.status] = (acc[order.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const deliveredCount = statusCounts['Delivered'] || 0;
  const delayedCount = statusCounts['Delayed'] || 0;
  const refundedCount = statusCounts['Refunded'] || 0;
  const inTransitCount = (statusCounts['In Transit'] || 0) + (statusCounts['Processing'] || 0);

  const getPercentage = (count: number) => (totalOrders > 0 ? Math.round((count / totalOrders) * 100) : 0);

  const summaryCards = [
    {
      title: 'Delivered',
      count: deliveredCount,
      percentage: getPercentage(deliveredCount),
      color: 'bg-emerald-500',
      badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      barColor: 'bg-emerald-500'
    },
    {
      title: 'Delayed',
      count: delayedCount,
      percentage: getPercentage(delayedCount),
      color: 'bg-red-500',
      badgeClass: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300 border-red-200 dark:border-red-800',
      barColor: 'bg-red-500'
    },
    {
      title: 'In Transit / Processing',
      count: inTransitCount,
      percentage: getPercentage(inTransitCount),
      color: 'bg-blue-500',
      badgeClass: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border-blue-200 dark:border-blue-800',
      barColor: 'bg-blue-500'
    },
    {
      title: 'Refunded',
      count: refundedCount,
      percentage: getPercentage(refundedCount),
      color: 'bg-zinc-500',
      badgeClass: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700',
      barColor: 'bg-zinc-500'
    }
  ];

  return (
    <div className="p-4 md:p-8 h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap justify-between items-end gap-4 mb-2 pl-2">
          <div>
            <h2 className="text-3xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">Order Database</h2>
            <p className="text-zinc-500 dark:text-zinc-400 mt-1 text-[15px] font-medium">Manage, select, and batch-update recent orders.</p>
          </div>

          {/* Top selection bar toggle */}
          {orders.length > 0 && (
            <div className="flex items-center gap-3">
              <button
                onClick={handleSelectAll}
                className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-zinc-900 rounded-full border border-black/5 dark:border-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer shadow-sm"
              >
                {allSelected ? (
                  <CheckSquare size={16} className="text-black dark:text-white" />
                ) : isSomeSelected ? (
                  <MinusSquare size={16} className="text-zinc-500 dark:text-zinc-400" />
                ) : (
                  <Square size={16} className="text-zinc-400 dark:text-zinc-500" />
                )}
                <span>{allSelected ? 'Deselect All' : 'Select All'} ({orders.length})</span>
              </button>
            </div>
          )}
        </div>

        {/* Summary Cards Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {summaryCards.map((card, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-zinc-900 p-5 rounded-3xl border border-black/[0.04] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col justify-between"
            >
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[12px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider truncate mr-1">
                    {card.title}
                  </span>
                  <span className={cn("text-[11px] font-bold px-2 py-0.5 rounded-full border shrink-0", card.badgeClass)}>
                    {card.percentage}%
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">
                    {card.count}
                  </span>
                  <span className="text-xs text-zinc-400 dark:text-zinc-500 font-medium">
                    / {totalOrders} orders
                  </span>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-zinc-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden mt-4">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${card.percentage}%` }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                  className={cn("h-full rounded-full", card.barColor)}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Floating/Sticky Batch Operations Bar when items selected */}
        <AnimatePresence>
          {selectedOrderIds.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="sticky top-0 z-20 bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 px-6 py-4 rounded-3xl shadow-lg border border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3 font-medium text-sm">
                <span className="w-6 h-6 rounded-full bg-white/10 dark:bg-black/10 flex items-center justify-center text-xs font-bold">
                  {selectedOrderIds.length}
                </span>
                <span>{selectedOrderIds.length === 1 ? '1 order selected' : `${selectedOrderIds.length} orders selected`}</span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Update Status Dropdown */}
                <div className="relative">
                  <button
                    onClick={() => setIsStatusMenuOpen(!isStatusMenuOpen)}
                    className="flex items-center gap-2 px-4 py-2 bg-white/10 dark:bg-black/10 hover:bg-white/20 dark:hover:bg-black/20 rounded-full text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <span>Update Status</span>
                    <ChevronDown size={14} className={cn("transition-transform", isStatusMenuOpen && "rotate-180")} />
                  </button>

                  {isStatusMenuOpen && (
                    <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 rounded-2xl shadow-xl border border-black/10 dark:border-white/10 py-2 z-30">
                      <div className="px-3 py-1.5 text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
                        Batch Change Status
                      </div>
                      {statusOptions.map((status) => (
                        <button
                          key={status}
                          onClick={() => handleBatchUpdateStatus(status)}
                          className="w-full text-left px-4 py-2 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors flex items-center justify-between cursor-pointer"
                        >
                          <span>{status}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Ask Assistant Button */}
                <button
                  onClick={handleAskAgentAboutSelected}
                  className="flex items-center gap-1.5 px-4 py-2 bg-white/10 dark:bg-black/10 hover:bg-white/20 dark:hover:bg-black/20 rounded-full text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Sparkles size={13} />
                  <span>Ask Assistant</span>
                </button>

                {/* Clear Selection */}
                <button
                  onClick={() => setSelectedOrderIds([])}
                  className="px-3 py-2 text-xs text-zinc-400 hover:text-white dark:text-zinc-500 dark:hover:text-zinc-900 font-medium transition-colors cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Search Bar */}
        <div className="relative flex items-center">
          <Search size={18} className="absolute left-4 text-zinc-400 dark:text-zinc-500 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search orders by Order ID or Customer Name..."
            className="w-full bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/10 rounded-2xl pl-11 pr-10 py-3 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 transition-all shadow-sm"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors cursor-pointer"
              title="Clear search filter"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Orders List */}
        <div className="grid gap-4">
          {filteredOrders.length === 0 ? (
            <div className="text-center py-16 bg-white dark:bg-zinc-900 rounded-3xl border border-black/[0.04] dark:border-white/10">
              <p className="text-zinc-400 dark:text-zinc-500 font-medium">
                {searchQuery ? `No orders found matching "${searchQuery}".` : "No orders found."}
              </p>
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="mt-3 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:underline cursor-pointer"
                >
                  Clear search filter
                </button>
              )}
            </div>
          ) : (
            filteredOrders.map((order) => {
              const isSelected = selectedOrderIds.includes(order.order_id);

              return (
                <div
                  key={order.order_id}
                  onClick={() => handleToggleSelect(order.order_id)}
                  className={cn(
                    "bg-white dark:bg-zinc-900 p-6 rounded-3xl border transition-all cursor-pointer flex justify-between items-center shadow-[0_2px_12px_rgba(0,0,0,0.02)]",
                    isSelected
                      ? "border-black dark:border-white ring-2 ring-black/5 dark:ring-white/10 bg-zinc-50/50 dark:bg-zinc-800/50"
                      : "border-black/[0.04] dark:border-white/10 hover:border-black/10 dark:hover:border-white/20"
                  )}
                >
                  <div className="flex items-center gap-4">
                    {/* Individual Checkbox */}
                    <button
                      type="button"
                      onClick={(e) => handleToggleSelect(order.order_id, e)}
                      className="p-1 rounded-lg text-zinc-400 hover:text-black dark:hover:text-white transition-colors shrink-0 cursor-pointer"
                    >
                      {isSelected ? (
                        <CheckSquare size={20} className="text-black dark:text-white" />
                      ) : (
                        <Square size={20} className="text-zinc-300 dark:text-zinc-600" />
                      )}
                    </button>

                    <div>
                      <div className="flex items-center gap-3">
                        <h3 className="font-semibold text-lg text-zinc-900 dark:text-zinc-100">{order.order_id}</h3>
                        <span className="px-3 py-1 bg-zinc-50 dark:bg-zinc-800 rounded-full text-xs font-medium text-zinc-600 dark:text-zinc-300 border border-black/5 dark:border-white/10">{order.city}</span>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-8 text-sm text-zinc-600 dark:text-zinc-400">
                        <div className="flex flex-col">
                          <span className="text-[11px] text-zinc-400 dark:text-zinc-500 font-medium uppercase tracking-wider mb-1">Customer</span>
                          <strong className="text-zinc-900 dark:text-zinc-100 text-[15px] font-semibold">{order.customer_id}</strong>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[11px] text-zinc-400 dark:text-zinc-500 font-medium uppercase tracking-wider mb-1">Amount</span>
                          <strong className="text-emerald-600 dark:text-emerald-400 text-[15px] font-semibold">${order.amount.toLocaleString()}</strong>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[11px] text-zinc-400 dark:text-zinc-500 font-medium uppercase tracking-wider mb-1">Date</span>
                          <strong className="text-zinc-600 dark:text-zinc-300 text-[15px] font-semibold">{new Date(order.date).toLocaleDateString()}</strong>
                        </div>
                        {order.delivered_date && (
                          <div className="flex flex-col">
                            <span className="text-[11px] text-zinc-400 dark:text-zinc-500 font-medium uppercase tracking-wider mb-1">Delivered On</span>
                            <strong className="text-zinc-900 dark:text-zinc-100 text-[15px] font-semibold">{new Date(order.delivered_date).toLocaleDateString()}</strong>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className={cn(
                    "px-4 py-1.5 text-xs font-medium rounded-full border shrink-0 ml-4",
                    order.status === 'Delivered' ? "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-300" : 
                    order.status === 'Delayed' ? "bg-red-50 border-red-200 text-red-700 dark:bg-red-950/50 dark:border-red-800 dark:text-red-300" :
                    order.status === 'Refunded' ? "bg-zinc-100 border-black/10 text-zinc-600 dark:bg-zinc-800 dark:border-white/10 dark:text-zinc-400" :
                    order.status === 'In Transit' ? "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/50 dark:border-blue-800 dark:text-blue-300" :
                    "bg-white border-black/10 text-zinc-900 dark:bg-zinc-900 dark:border-white/10 dark:text-zinc-100"
                  )}>
                    {order.status}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

const ReviewsView = ({ onAction }: { onAction: (msg?: string) => void }) => {
  return (
  <div className="p-4 md:p-8 h-full overflow-y-auto">
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex justify-between items-end mb-8 pl-2">
        <div>
          <h2 className="text-3xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">Customer Reviews</h2>
          <p className="text-zinc-500 dark:text-zinc-400 mt-1 text-[15px] font-medium">Monitor and manage customer feedback.</p>
        </div>
      </div>

      <div className="grid gap-4">
        {MOCK_DB.reviews?.length === 0 ? (
          <div className="text-center py-20 bg-white dark:bg-zinc-900 rounded-3xl border border-black/[0.04] dark:border-white/10">
            <p className="text-zinc-400 dark:text-zinc-500 font-medium">No reviews found.</p>
          </div>
        ) : (
          MOCK_DB.reviews?.map((review, i) => (
            <div key={i} className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-black/[0.04] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex justify-between items-start transition-all hover:border-black/10 dark:hover:border-white/20">
              <div className="flex gap-5 max-w-[80%]">
                <div className="w-12 h-12 bg-zinc-50 dark:bg-zinc-800 rounded-full flex items-center justify-center border border-black/5 dark:border-white/10 shrink-0 mt-1">
                  <User className="text-zinc-400 dark:text-zinc-500" size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-[17px] text-zinc-900 dark:text-zinc-100">{review.customer_id}</span>
                    <span className="text-[12px] text-zinc-400 dark:text-zinc-500">•</span>
                    <span className="text-[13px] text-zinc-500 dark:text-zinc-400 font-medium">{new Date(review.date).toLocaleDateString()}</span>
                  </div>
                  <div className="flex gap-1 mb-3">
                    {[1, 2, 3, 4, 5].map(star => (
                      <Sparkles key={star} size={14} className={star <= review.score ? "text-yellow-400 fill-yellow-400" : "text-zinc-200 dark:text-zinc-700"} />
                    ))}
                  </div>
                  <p className="text-zinc-700 dark:text-zinc-300 text-[15px] leading-relaxed mb-3">"{review.text}"</p>
                  <div className="flex gap-4 text-[12px] font-medium">
                    <span className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-800 px-3 py-1 rounded-full border border-black/5 dark:border-white/10">Order: <strong className="text-zinc-800 dark:text-zinc-200">{review.order_id}</strong></span>
                    <span className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-800 px-3 py-1 rounded-full border border-black/5 dark:border-white/10">Category: <strong className="text-zinc-800 dark:text-zinc-200 capitalize">{review.product_category}</strong></span>
                  </div>
                </div>
              </div>
              <button onClick={() => onAction(`Draft a customer response for review ${review.review_id} from ${review.customer_id}. Offer a solution.`)} className="px-4 py-2 text-[12px] font-medium rounded-full bg-white dark:bg-zinc-800 border border-black/10 dark:border-white/10 text-zinc-600 dark:text-zinc-300 hover:text-black dark:hover:text-white hover:border-black/20 dark:hover:border-white/30 transition-colors cursor-pointer">
                Draft Response
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  </div>
  );
};

const ReportsView = ({ onAction }: { onAction: (msg?: string) => void }) => {
  const handleGenerateReport = () => {
    onAction();
  };

  const handleDownloadCSV = (report: any) => {
    const rows: string[][] = [];

    rows.push(['Report Title', report.title || '']);
    rows.push(['Year', report.year ? String(report.year) : '']);
    rows.push(['Executive Summary', report.executive_summary || '']);
    rows.push([]);

    if (report.metrics && report.metrics.length > 0) {
      rows.push(['Key Performance Metrics']);
      rows.push(['Metric Label', 'Value', 'Trend']);
      report.metrics.forEach((m: any) => {
        rows.push([m.label || '', String(m.value ?? ''), m.trend || '']);
      });
      rows.push([]);
    }

    if (report.key_insights && report.key_insights.length > 0) {
      rows.push(['Key Insights']);
      report.key_insights.forEach((insight: string) => {
        rows.push([insight]);
      });
      rows.push([]);
    }

    if (report.recommendations && report.recommendations.length > 0) {
      rows.push(['Strategic Recommendations']);
      report.recommendations.forEach((rec: string) => {
        rows.push([rec]);
      });
      rows.push([]);
    }

    if (report.detailed_analysis) {
      rows.push(['Detailed Analysis']);
      rows.push([report.detailed_analysis]);
    }

    const csvContent = rows
      .map(row =>
        row
          .map(field => {
            const str = String(field ?? '');
            if (str.includes('"') || str.includes(',') || str.includes('\n')) {
              return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
          })
          .join(',')
      )
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const filename = `${(report.title || 'Report').toLowerCase().replace(/[^a-z0-9]/g, '_')}_${report.year || '2017'}.csv`;
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadPDF = (report: any) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to download or print the PDF report.');
      return;
    }

    const metricsHtml = report.metrics && report.metrics.length > 0
      ? `
        <div class="section">
          <h3>Key Performance Metrics</h3>
          <div class="metrics-grid">
            ${report.metrics.map((m: any) => `
              <div class="metric-card">
                <div class="metric-label">${m.label}</div>
                <div class="metric-val">${m.label.toLowerCase().includes('revenue') || m.label.toLowerCase().includes('value') ? '$' : ''}${m.value?.toLocaleString() || 0} <span class="trend">${m.trend || ''}</span></div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : '';

    const insightsHtml = report.key_insights && report.key_insights.length > 0
      ? `
        <div class="section">
          <h3>Key Insights</h3>
          <ul>
            ${report.key_insights.map((insight: string) => `<li>${insight}</li>`).join('')}
          </ul>
        </div>
      ` : '';

    const recommendationsHtml = report.recommendations && report.recommendations.length > 0
      ? `
        <div class="section">
          <h3>Strategic Recommendations</h3>
          <ul>
            ${report.recommendations.map((rec: string) => `<li>${rec}</li>`).join('')}
          </ul>
        </div>
      ` : '';

    const detailedHtml = report.detailed_analysis
      ? `
        <div class="section">
          <h3>Detailed Analysis</h3>
          <p style="white-space: pre-wrap; font-size: 14px; line-height: 1.6;">${report.detailed_analysis.replace(/#/g, '')}</p>
        </div>
      ` : '';

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${report.title} - ${report.year}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 40px; color: #111; max-width: 800px; margin: 0 auto; }
            h1 { font-size: 28px; margin-bottom: 4px; font-weight: 700; }
            .subtitle { color: #666; font-size: 14px; margin-bottom: 30px; font-weight: 500; }
            .summary { background: #f9f9f9; padding: 20px; border-radius: 12px; margin-bottom: 30px; border: 1px solid #eee; }
            .summary h3 { margin-top: 0; font-size: 16px; margin-bottom: 8px; }
            .summary p { margin: 0; color: #444; font-size: 14px; line-height: 1.6; }
            .section { margin-bottom: 30px; }
            .section h3 { font-size: 18px; border-bottom: 2px solid #eee; padding-bottom: 8px; margin-bottom: 16px; }
            .metrics-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
            .metric-card { background: #f9f9f9; padding: 16px; border-radius: 10px; border: 1px solid #eee; }
            .metric-label { font-size: 11px; text-transform: uppercase; color: #777; font-weight: 600; margin-bottom: 6px; }
            .metric-val { font-size: 22px; font-weight: 700; }
            .trend { font-size: 12px; color: #10b981; font-weight: 600; margin-left: 6px; }
            ul { padding-left: 20px; color: #333; line-height: 1.6; font-size: 14px; }
            li { margin-bottom: 8px; }
            @media print {
              body { padding: 0; }
            }
          </style>
        </head>
        <body>
          <h1>${report.title}</h1>
          <div class="subtitle">Retail Agent Performance Report • ${report.year}</div>
          
          <div class="summary">
            <h3>Executive Summary</h3>
            <p>${report.executive_summary}</p>
          </div>

          ${metricsHtml}
          ${insightsHtml}
          ${recommendationsHtml}
          ${detailedHtml}

          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
              }, 300);
            };
          </script>
        </body>
      </html>
    `);

    printWindow.document.close();
  };

  return (
    <div className="p-4 md:p-8 h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex justify-between items-end mb-8 pl-2">
          <div>
            <h2 className="text-3xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">Reports</h2>
            <p className="text-zinc-500 dark:text-zinc-400 mt-1 text-[15px] font-medium">Insights and summaries generated by AI.</p>
          </div>
          <button onClick={handleGenerateReport} className="px-5 py-2.5 bg-black text-white dark:bg-white dark:text-black rounded-full text-[13px] font-medium hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer">
            + Generate report
          </button>
        </div>

        <div className="grid gap-6">
          {MOCK_DB.reports.length === 0 ? (
            <div className="text-center py-20 bg-white dark:bg-zinc-900 rounded-3xl border border-black/[0.04] dark:border-white/10">
              <p className="text-zinc-400 dark:text-zinc-500 font-medium">No reports generated yet. Ask the agent to generate a performance report.</p>
            </div>
          ) : (
            [...MOCK_DB.reports].reverse().map((report, i) => (
              <div key={i} className="bg-white dark:bg-zinc-900 rounded-[32px] border border-black/[0.04] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] overflow-hidden hover:border-black/10 dark:hover:border-white/20 transition-all">
                <div className="bg-zinc-50/50 dark:bg-zinc-800/50 px-6 md:px-10 py-6 border-b border-black/[0.04] dark:border-white/10 flex flex-wrap gap-4 justify-between items-center">
                  <div className="flex items-center gap-3">
                    <h3 className="font-semibold text-[20px] text-zinc-900 dark:text-zinc-100 tracking-tight">{report.title}</h3>
                    <span className="text-[12px] font-medium bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 px-4 py-1.5 rounded-full border border-black/5 dark:border-white/10">{report.year}</span>
                  </div>

                  {/* Download Action Buttons */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleDownloadCSV(report)}
                      title="Download Report as CSV"
                      className="flex items-center gap-1.5 text-[12px] font-medium bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 px-3.5 py-2 rounded-full border border-black/5 dark:border-white/10 transition-colors cursor-pointer shadow-sm"
                    >
                      <FileSpreadsheet size={14} className="text-emerald-600 dark:text-emerald-400" />
                      <span>Download CSV</span>
                    </button>

                    <button
                      onClick={() => handleDownloadPDF(report)}
                      title="Download / Print Report as PDF"
                      className="flex items-center gap-1.5 text-[12px] font-medium bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 px-3.5 py-2 rounded-full border border-black/5 dark:border-white/10 transition-colors cursor-pointer shadow-sm"
                    >
                      <FileText size={14} className="text-red-500 dark:text-red-400" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                </div>
                <div className="p-10">
                  <h4 className="font-semibold text-zinc-900 dark:text-zinc-100 mb-3 text-[15px]">Executive Summary</h4>
                  <p className="text-zinc-500 dark:text-zinc-400 leading-relaxed mb-10 font-medium text-[14px]">{report.executive_summary}</p>
                  
                  {report.metrics && report.metrics.length > 0 && (
                    <div className="mb-12">
                      <h4 className="font-semibold text-zinc-900 dark:text-zinc-100 mb-5 text-[15px]">Key Performance Metrics</h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        {report.metrics.filter((m: any) => m.value !== 'N/A' && m.value !== 'n/a').map((m: any, idx: number) => (
                          <div key={idx} className="p-6 bg-zinc-50/50 dark:bg-zinc-800/50 border border-black/[0.04] dark:border-white/10 rounded-3xl">
                            <span className="text-[11px] text-zinc-400 dark:text-zinc-500 font-medium uppercase tracking-wider block mb-2">{m.label}</span>
                            <div className="flex items-end gap-3">
                              <span className="text-[28px] font-semibold text-zinc-900 dark:text-zinc-100 tracking-tight leading-none">
                                {m.label.toLowerCase().includes('revenue') || m.label.toLowerCase().includes('value') || m.label.toLowerCase().includes('price') || m.label.toLowerCase().includes('cost') || m.label.toLowerCase().includes('amount') ? '$' : ''}
                                {m.value?.toLocaleString() || 0}
                              </span>
                              {m.trend && m.trend !== 'N/A' && m.trend !== 'n/a' && (
                                <span className={cn(
                                  "text-[13px] font-semibold mb-1",
                                  m.trend.startsWith('+') ? "text-emerald-500 dark:text-emerald-400" : m.trend.startsWith('-') ? "text-red-500 dark:text-red-400" : "text-zinc-400 dark:text-zinc-500"
                                )}>
                                  {m.trend}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {report.detailed_analysis && (
                    <div className="mb-12 border-t border-black/[0.04] dark:border-white/10 pt-10">
                      <h4 className="font-semibold text-zinc-900 dark:text-zinc-100 mb-5 text-[15px]">Detailed Analysis</h4>
                      <div className="markdown-body text-zinc-500 dark:text-zinc-400 text-[14px] leading-relaxed font-medium">
                        <ReactMarkdown>{report.detailed_analysis}</ReactMarkdown>
                      </div>
                    </div>
                  )}
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-10 border-t border-black/[0.04] dark:border-white/10 pt-10">
                    <div>
                      <h4 className="font-semibold text-zinc-900 dark:text-zinc-100 mb-5 text-[15px]">Key Insights</h4>
                      <div className="grid gap-4">
                        {report.key_insights?.map((insight: string, idx: number) => (
                          <div key={idx} className="bg-zinc-50/50 dark:bg-zinc-800/50 p-5 rounded-[24px] flex items-start gap-4 border border-black/[0.02] dark:border-white/5">
                            <div className="w-6 h-6 rounded-full bg-white dark:bg-zinc-700 border border-black/5 dark:border-white/10 flex items-center justify-center shrink-0">
                              <CheckCircle2 size={12} className="text-zinc-400 dark:text-zinc-400" />
                            </div>
                            <span className="text-zinc-600 dark:text-zinc-300 font-medium leading-relaxed text-[13.5px]">{insight}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {report.recommendations && (
                      <div>
                        <h4 className="font-semibold text-zinc-900 dark:text-zinc-100 mb-5 text-[15px]">Strategic Recommendations</h4>
                        <div className="grid gap-4">
                          {report.recommendations?.map((rec: string, idx: number) => (
                            <div key={idx} className="bg-zinc-900 dark:bg-zinc-950 text-white p-5 rounded-[24px] flex items-start gap-4 border dark:border-white/10">
                              <div className="w-6 h-6 rounded-full bg-white/10 dark:bg-white/20 flex items-center justify-center shrink-0">
                                <Sparkles size={12} className="text-white/80" />
                              </div>
                              <span className="text-zinc-200 dark:text-zinc-300 font-medium leading-relaxed text-[13.5px]">{rec}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const DashboardsView = ({ onAction }: { onAction: (msg?: string) => void }) => {
  const handleGenerateDashboard = () => {
    onAction();
  };

  return (
    <div className="p-4 md:p-8 h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex justify-between items-end mb-8 pl-2">
          <div>
            <h2 className="text-3xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">Dashboards</h2>
            <p className="text-zinc-500 dark:text-zinc-400 mt-1 text-[15px] font-medium">Visual metrics and sales performance.</p>
          </div>
          <button onClick={handleGenerateDashboard} className="px-5 py-2.5 bg-black text-white dark:bg-white dark:text-black rounded-full text-[13px] font-medium hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer">
            + Create dashboard
          </button>
        </div>

        <div className="grid gap-6">
          {MOCK_DB.dashboards.length === 0 ? (
            <div className="text-center py-20 bg-white dark:bg-zinc-900 rounded-3xl border border-black/[0.04] dark:border-white/10">
              <p className="text-zinc-400 dark:text-zinc-500 font-medium">No dashboards created yet. Ask the agent to create a dashboard for sales metrics.</p>
            </div>
          ) : (
            [...MOCK_DB.dashboards].reverse().map((dashboard, i) => {
              const mainChartMax = Math.max(...(dashboard.main_chart?.data || []).map((m: any) => m.value || 0));
              const secondaryChartMax = Math.max(...(dashboard.secondary_chart?.data || []).map((m: any) => m.value || 0));

              return (
                <div key={i} className="flex flex-col gap-6 mb-12">
                  <h3 className="font-semibold text-2xl text-zinc-900 dark:text-zinc-100 tracking-tight pl-2">{dashboard.title}</h3>
                  
                  {/* KPIs Row */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {dashboard.kpis?.filter((kpi: any) => kpi.value !== 'N/A' && kpi.value !== 'n/a').map((kpi: any, idx: number) => (
                      <div key={idx} className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-black/[0.04] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col justify-between hover:border-black/10 dark:hover:border-white/20 transition-all">
                        <span className="text-[12px] text-zinc-400 dark:text-zinc-500 font-medium uppercase tracking-wider mb-2">{kpi.label}</span>
                        <div className="flex items-end justify-between">
                          <span className="text-2xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight leading-none">{kpi.value}</span>
                          {kpi.trend && kpi.trend !== 'N/A' && kpi.trend !== 'n/a' && (
                            <span className={cn(
                              "text-[12px] font-semibold",
                              kpi.trend.startsWith('+') ? "text-emerald-500 dark:text-emerald-400" : kpi.trend.startsWith('-') ? "text-red-500 dark:text-red-400" : "text-zinc-400 dark:text-zinc-500"
                            )}>
                              {kpi.trend}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Main Chart */}
                    <div className="lg:col-span-2 bg-white dark:bg-zinc-900 p-8 rounded-[32px] border border-black/[0.04] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col">
                      <h4 className="font-semibold text-[17px] text-zinc-900 dark:text-zinc-100 tracking-tight mb-1">{dashboard.main_chart?.title}</h4>
                      <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-medium mb-8 uppercase tracking-wider">{dashboard.main_chart?.type} Chart</p>
                      
                      <div className="flex-1 flex flex-col justify-start gap-5">
                        {dashboard.main_chart?.data?.map((metric: any, idx: number) => {
                          const heightPercent = mainChartMax > 0 ? (metric.value / mainChartMax) * 100 : 0;
                          return (
                            <div key={idx} className="flex items-center gap-5">
                              <div className="w-24 text-[13px] font-medium text-zinc-500 dark:text-zinc-400 truncate text-right">{metric.label}</div>
                              <div className="flex-1 h-9 bg-zinc-50/80 dark:bg-zinc-800/80 rounded-full flex items-center border border-black/5 dark:border-white/10 p-1.5 relative overflow-hidden">
                                <motion.div 
                                  initial={{ width: 0 }}
                                  animate={{ width: `${Math.max(heightPercent, 5)}%` }}
                                  className="h-full bg-black dark:bg-zinc-100 rounded-full shadow-sm absolute left-1.5"
                                />
                                <span className={cn("text-[12px] font-semibold tracking-tight absolute z-10", heightPercent > 15 ? "text-white dark:text-zinc-900 left-4" : "text-zinc-700 dark:text-zinc-300 left-8")} style={{ left: heightPercent > 15 ? 16 : `calc(${Math.max(heightPercent, 5)}% + 14px)` }}>
                                  {metric.value.toLocaleString()}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-col gap-6">
                      {/* Secondary Chart */}
                      <div className="bg-white dark:bg-zinc-900 p-8 rounded-[32px] border border-black/[0.04] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex-1">
                        <h4 className="font-semibold text-[15px] text-zinc-900 dark:text-zinc-100 tracking-tight mb-1">{dashboard.secondary_chart?.title}</h4>
                        <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-medium mb-6 uppercase tracking-wider">{dashboard.secondary_chart?.type} Chart</p>
                        
                        <div className="flex flex-col gap-4">
                          {dashboard.secondary_chart?.data?.map((metric: any, idx: number) => {
                            const pct = secondaryChartMax > 0 ? (metric.value / secondaryChartMax) * 100 : 0;
                            return (
                              <div key={idx} className="flex flex-col gap-1.5">
                                <div className="flex justify-between text-[12px] font-medium">
                                  <span className="text-zinc-600 dark:text-zinc-400 truncate mr-2">{metric.label}</span>
                                  <span className="text-zinc-900 dark:text-zinc-100 font-semibold">{metric.value.toLocaleString()}</span>
                                </div>
                                <div className="h-2 w-full bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                                  <motion.div 
                                    initial={{ width: 0 }}
                                    animate={{ width: `${pct}%` }}
                                    className="h-full bg-black dark:bg-zinc-100 rounded-full"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Recent Activity */}
                      <div className="bg-white dark:bg-zinc-900 p-8 rounded-[32px] border border-black/[0.04] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex-1">
                        <h4 className="font-semibold text-[15px] text-zinc-900 dark:text-zinc-100 tracking-tight mb-6">Quick Insights</h4>
                        <div className="flex flex-col gap-4">
                          {dashboard.recent_activity?.map((activity: any, idx: number) => (
                            <div key={idx} className="flex items-start gap-3">
                              <div className="w-5 h-5 rounded-full bg-zinc-50 dark:bg-zinc-800 border border-black/5 dark:border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                                <Activity size={10} className="text-zinc-400 dark:text-zinc-500" />
                              </div>
                              <p className="text-[13px] text-zinc-600 dark:text-zinc-300 leading-relaxed font-medium">{activity.text}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

const BottomNav = ({ activeTab, setActiveTab }: { activeTab: string, setActiveTab: (t: string) => void }) => {
  const menuItems = [
    { id: 'chat', label: 'Chat', icon: Bot },
    { id: 'dashboards', label: 'Stats', icon: Activity },
    { id: 'reports', label: 'Reports', icon: Search },
    { id: 'orders', label: 'Orders', icon: Database },
    { id: 'reviews', label: 'Reviews', icon: Briefcase },
  ];

  return (
    <div className="md:hidden flex items-center justify-around bg-white dark:bg-zinc-900 border-t border-black/5 dark:border-white/10 px-2 py-3 shrink-0 pb-safe">
      {menuItems.map((item) => (
        <button
          key={item.id}
          onClick={() => setActiveTab(item.id)}
          className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-xl transition-all cursor-pointer",
            activeTab === item.id 
              ? "text-black dark:text-white" 
              : "text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300"
          )}
        >
          <item.icon size={20} strokeWidth={activeTab === item.id ? 2.5 : 2} />
          <span className="text-[10px] font-medium">{item.label}</span>
        </button>
      ))}
    </div>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState('chat');
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentTool, setCurrentTool] = useState<ToolCall | null>(null);
  const [agentSteps, setAgentSteps] = useState<AgentStep[]>([]);
  const [streamingText, setStreamingText] = useState("");

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('app-theme') as 'light' | 'dark' | null;
      if (saved === 'light' || saved === 'dark') return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('app-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleSendMessage = async (msg: string) => {
    setIsProcessing(true);
    setStreamingText("");
    setAgentSteps([]);
    try {
      await sendMessageToAgentStream(history, msg, (data) => {
        if (data.isDone) {
          setHistory(data.history);
          setIsProcessing(false);
          setStreamingText("");
        } else {
          setHistory(data.history);
          setAgentSteps(data.steps);
          setStreamingText(data.currentText);
        }
      });
    } catch (e) {
      console.error(e);
      setIsProcessing(false);
    }
  };

  const handleAction = (msg?: string) => {
    setActiveTab('chat');
    if (msg) {
      handleSendMessage(msg);
    }
  };

  return (
    <div className="flex flex-col md:flex-row h-screen font-sans text-zinc-900 dark:text-zinc-100 bg-[#F3F3F3] dark:bg-zinc-950 transition-colors duration-200 overflow-hidden selection:bg-black selection:text-white dark:selection:bg-white dark:selection:text-black">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} theme={theme} toggleTheme={toggleTheme} />
      
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between px-6 pt-6 pb-2 shrink-0">
        <button onClick={() => window.location.reload()} className="text-2xl font-bold text-black dark:text-white tracking-tight text-left hover:opacity-70 transition-opacity">
          Retail Agent Dashboard
        </button>
        <ThemeToggle theme={theme} toggleTheme={toggleTheme} variant="compact" />
      </div>

      <main className="flex-1 flex flex-col overflow-hidden relative px-4 pb-4 pt-2 md:pt-6 md:pb-6 md:pr-6 md:pl-2">
        <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden relative">
          {activeTab === 'chat' && (
            <ChatInterface 
              history={history} 
              onSendMessage={handleSendMessage} 
              isProcessing={isProcessing}
              currentTool={currentTool}
              agentSteps={agentSteps}
              streamingText={streamingText}
              setActiveTab={setActiveTab}
            />
          )}
          {activeTab === 'orders' && <OrdersView onAction={handleAction} />}
          {activeTab === 'reviews' && <ReviewsView onAction={handleAction} />}
          {activeTab === 'reports' && <ReportsView onAction={handleAction} />}
          {activeTab === 'dashboards' && <DashboardsView onAction={handleAction} />}
        </div>
        
        <div className="mt-4 px-4 text-[11px] text-zinc-400 dark:text-zinc-500 text-center md:text-right shrink-0">
          Data via <a href="https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce" target="_blank" className="underline hover:text-zinc-600 dark:hover:text-zinc-300 font-medium">Olist E-Commerce Dataset</a>
        </div>
      </main>

      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />
    </div>
  );
}
