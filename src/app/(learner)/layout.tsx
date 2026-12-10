import { AppHeader } from '@/components/layout/AppHeader';

export default function LearnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <div className="calm-fade mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-8 sm:py-10">{children}</div>
    </div>
  );
}
