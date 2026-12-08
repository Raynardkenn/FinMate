import './globals.css';
import AuthGate from '@/components/AuthGate';
export const metadata = { title: 'FinMate', description: 'Personal finance dengan AI' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="id" data-theme="system"><body><AuthGate>{children}</AuthGate></body></html>);
}
