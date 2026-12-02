'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { normalizeCurrency } from '@/lib/format';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  model?: string;
}

interface ChatResponse {
  response: string;
  model_used: string;
  context_used: string;
}

type ChatMode = 'cloud' | 'local';

/** Los LLM pueden tardar bastante en responder. */
const CHAT_TIMEOUT_MS = 60_000;
const TEST_TIMEOUT_MS = 10_000;

const DEFAULT_CHAT_MODE: ChatMode =
  process.env.NEXT_PUBLIC_API_CHAT_PATH === 'local' ? 'local' : 'cloud';

const SUGGESTIONS = [
  { icon: '💰', text: '¿Qué precios tienen los helados?' },
  { icon: '📦', text: '¿Hay Cervezas?' },
  { icon: '🔍', text: 'Muéstrame productos en oferta' },
  { icon: '📋', text: '¿Qué marcas de Lácteos tienen?' },
];

/** Selector de modo, endpoint y botón Test: solo útiles al desarrollar. */
const SHOW_DEV_TOOLS = process.env.NODE_ENV !== 'production';

const newId = () => crypto.randomUUID();

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [chatMode, setChatMode] = useState<ChatMode>(DEFAULT_CHAT_MODE);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Ruta relativa: el rewrite de next.config.ts la reenvía al backend
  const CHAT_API_URL = `/api/proxy/chat/${chatMode}/`;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(scrollToBottom, [messages]);

  const handleSendMessage = useCallback(async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = { id: newId(), text: input.trim(), sender: 'user' };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS);

    try {
      const response = await fetch(CHAT_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMessage.text }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Error HTTP ${response.status}: ${errorText}`);
      }

      const data: ChatResponse = await response.json();

      const botMessage: Message = {
        id: newId(),
        text: normalizeCurrency(data.response),
        sender: 'bot',
        model: data.model_used,
      };

      setMessages(prev => [...prev, botMessage]);

    } catch (error: unknown) {
      console.error('❌ Error:', error);

      const errorText = isAbortError(error)
        ? '⏰ La solicitud tardó demasiado. Intenta nuevamente.'
        : `❌ Error: ${errorMessage(error)}`;

      setMessages(prev => [...prev, {
        id: newId(),
        text: errorText,
        sender: 'bot',
      }]);
    } finally {
      clearTimeout(timeoutId);
      setIsLoading(false);
      inputRef.current?.focus();
    }
  }, [input, isLoading, CHAT_API_URL]);

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const clearChat = () => setMessages([]);

  const testConnection = async () => {
    setIsLoading(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TEST_TIMEOUT_MS);
    try {
      const response = await fetch(CHAT_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'test connection' }),
        signal: controller.signal,
      });

      setMessages(prev => [...prev, {
        id: newId(),
        text: response.ok
          ? `✅ Conexión exitosa con la API (modo: ${chatMode})`
          : `❌ Error HTTP ${response.status}`,
        sender: 'bot',
      }]);
    } catch (error: unknown) {
      setMessages(prev => [...prev, {
        id: newId(),
        text: isAbortError(error)
          ? '⏰ La API no respondió a tiempo'
          : `❌ Falló la conexión: ${errorMessage(error)}`,
        sender: 'bot',
      }]);
    } finally {
      clearTimeout(timeoutId);
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-dvh bg-linear-to-br from-blue-50 to-indigo-100">
      <div className="flex flex-col flex-1 min-h-0 max-w-4xl w-full mx-auto p-3 sm:p-4">

        <header className="bg-white rounded-2xl shadow-lg p-4 sm:p-5 mb-3 sm:mb-4 border border-gray-100">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-linear-to-r from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
                <span className="text-2xl text-white">🤖</span>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-800">
                  Lynda Carolyn Chatbot
                </h1>
                {SHOW_DEV_TOOLS ? (
                  <p className="text-xs text-gray-500">
                    Endpoint: {CHAT_API_URL}
                  </p>
                ) : (
                  <p className="text-sm text-gray-500">
                    Consulta precios y productos del almacén
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center space-x-2">
              {SHOW_DEV_TOOLS && (
                <>
              {/* Selector de modo */}
              <button
                onClick={() => setChatMode('cloud')}
                className={`px-3 py-1 text-sm rounded-lg transition duration-200 ${
                  chatMode === 'cloud'
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                ☁️ Cloud
              </button>
              <button
                onClick={() => setChatMode('local')}
                className={`px-3 py-1 text-sm rounded-lg transition duration-200 ${
                  chatMode === 'local'
                    ? 'bg-purple-500 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                🖥️ Local
              </button>

              <button
                onClick={testConnection}
                disabled={isLoading}
                className="px-4 py-2 text-sm bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:bg-gray-400 transition duration-200"
              >
                Test
              </button>
                </>
              )}

              {messages.length > 0 && (
                <button
                  onClick={clearChat}
                  className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition duration-200"
                >
                  🗑️ Limpiar
                </button>
              )}
            </div>
          </div>
        </header>

        <div className="flex-1 bg-white rounded-2xl shadow-lg overflow-hidden border border-gray-100">
          <div className="flex flex-col h-full">
            <div className="bg-linear-to-r from-gray-50 to-blue-50 p-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                  <span className="text-sm font-medium text-gray-700">En línea</span>
                </div>
                <span className="text-xs text-gray-500">
                  {messages.length} mensajes
                </span>
              </div>
            </div>

            <div
              role="log"
              aria-live="polite"
              aria-label="Conversación"
              className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-linear-to-b from-white to-blue-50/30"
            >
              {messages.length === 0 && (
                <div className="text-center py-12">
                  <div className="w-20 h-20 bg-linear-to-r from-blue-100 to-purple-100 rounded-3xl flex items-center justify-center mx-auto mb-4">
                    <span className="text-3xl">🛒</span>
                  </div>
                  <h3 className="text-xl font-semibold text-gray-800 mb-2">
                    ¡Hola! Soy Celeste, tu asistente
                  </h3>
                  <p className="text-gray-600 mb-4">
                    Pregúntame por productos, precios o stock.
                  </p>
                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3 max-w-lg mx-auto">
                    {SUGGESTIONS.map(({ icon, text }) => (
                      <button
                        type="button"
                        key={text}
                        onClick={() => setInput(text)}
                        className="bg-blue-50 rounded-lg p-3 text-sm text-left text-gray-700 border border-blue-100 cursor-pointer hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition duration-200"
                      >
                        {icon} &quot;{text}&quot;
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in`}
                >
                  <div className="flex max-w-[90%] sm:max-w-[85%] space-x-3">
                    {msg.sender === 'bot' && (
                      <div className="shrink-0 w-8 h-8 bg-linear-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white text-sm font-bold">
                        AI
                      </div>
                    )}
                    <div className="flex flex-col">
                      <div
                        className={`px-4 py-3 rounded-2xl text-[15px] leading-relaxed whitespace-pre-wrap shadow-sm ${
                          msg.sender === 'user'
                            ? 'bg-linear-to-r from-blue-500 to-blue-600 text-white rounded-br-md'
                            : 'bg-white text-gray-800 rounded-tl-md border border-gray-200'
                        }`}
                      >
                        {msg.text}
                      </div>
                      {msg.model && (
                        <span className="text-xs text-gray-400 mt-1 ml-1">
                          {msg.model}
                        </span>
                      )}
                    </div>
                    {msg.sender === 'user' && (
                      <div className="shrink-0 w-8 h-8 bg-linear-to-r from-gray-500 to-gray-700 rounded-full flex items-center justify-center text-white text-sm font-bold">
                        TÚ
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {isLoading && (
                <div className="flex justify-start animate-fade-in">
                  <div className="flex space-x-3">
                    <div className="shrink-0 w-8 h-8 bg-linear-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white text-sm font-bold">
                      AI
                    </div>
                    <div className="px-4 py-3 rounded-2xl bg-white border border-gray-200 shadow-sm">
                      <div className="flex space-x-2">
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-4 border-t border-gray-200 bg-white">
              <div className="flex space-x-3">
                <div className="flex-1 relative">
                  <input
                    ref={inputRef}
                    type="text"
                    aria-label="Mensaje"
                    autoFocus
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyPress}
                    placeholder="Escribe tu consulta sobre productos, precios o stock..."
                    className="w-full p-4 pr-20 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 text-gray-800 placeholder-gray-500 transition duration-200"
                    disabled={isLoading}
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">
                    ↵ Enter
                  </div>
                </div>
                <button
                  onClick={handleSendMessage}
                  className={`p-4 px-6 text-white rounded-xl font-semibold transition duration-200 shadow-sm ${
                    isLoading || !input.trim()
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-linear-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 hover:scale-105'
                  }`}
                  disabled={isLoading || !input.trim()}
                >
                  {isLoading ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    'Enviar'
                  )}
                </button>
              </div>
              <div className="text-xs text-gray-500 text-center mt-3">
                Presiona Enter para enviar{SHOW_DEV_TOOLS && ` • Modo: ${chatMode}`}
              </div>
            </div>
          </div>
        </div>

        <footer className="text-center text-xs text-gray-500 mt-3 pb-1">
          Powered by AI Assistant • 2026
        </footer>
      </div>
    </div>
  );
}