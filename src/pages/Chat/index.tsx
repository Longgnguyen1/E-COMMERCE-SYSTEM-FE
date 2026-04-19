import ChatInterface from './ChatInterface';

export default function ChatPage() {
  return (
    <div>
      <h2 className="text-2xl font-bold text-slate-900 mb-6">Messages</h2>
      <ChatInterface />
    </div>
  );
}
