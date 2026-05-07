import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useNavigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider } from "@/components/ui/sidebar";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { useState } from "react";
import type { Mode } from "@/types/wizard";
import AppSidebar from "@/components/AppSidebar";
import TopBar from "@/components/TopBar";
import WizardPage from "@/pages/WizardPage";
import JoinTeamPage from "@/pages/JoinTeamPage";
import LibraryPage from "@/pages/LibraryPage";
import SettingsLayout from "@/pages/settings/SettingsLayout";
import ProfileSettings from "@/pages/settings/ProfileSettings";
import BrandVoiceSettings from "@/pages/settings/BrandVoiceSettings";
import GlossarySettings from "@/pages/settings/GlossarySettings";
import TeamSettings from "@/pages/settings/TeamSettings";
import AuthPage from "@/pages/AuthPage";
import NotFound from "@/pages/NotFound";
import MarketingPage from "@/pages/modes/Marketing";
import LongFormWritingPage from "@/pages/modes/LongFormWriting";
import TextToImagePage from "@/pages/modes/TextToImage";
import PromptEngineerPage from "@/pages/modes/PromptEngineer";

const queryClient = new QueryClient();

function AppShell() {
  const { user, loading } = useAuth();
  const [currentMode, setCurrentMode] = useState<Mode>("marketing");
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return <AuthPage />;

  const handleModeChange = (mode: Mode) => {
    setCurrentMode(mode);
    if (mode === 'marketing') {
      navigate("/modes/marketing");
    } else if (mode === 'longform') {
      navigate("/modes/long-form-writing");
    } else if (mode === 'text-to-image') {
      navigate("/modes/text-to-image");
    } else if (mode === 'prompt-engineer') {
      navigate("/modes/prompt-engineer");
    } else {
      navigate("/");
    }
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar currentMode={currentMode} onModeChange={handleModeChange} />
        <div className="flex-1 flex flex-col min-w-0">
          <TopBar />
          <main className="flex-1 overflow-hidden">
            <Routes>
              <Route path="/" element={<WizardPage mode={currentMode} />} />
              <Route path="/modes/marketing" element={<MarketingPage />} />
              <Route path="/modes/long-form-writing" element={<LongFormWritingPage />} />
              <Route path="/modes/text-to-image" element={<TextToImagePage />} />
              <Route path="/modes/prompt-engineer" element={<PromptEngineerPage />} />
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/settings" element={<SettingsLayout />}>
                <Route path="profile" element={<ProfileSettings />} />
                <Route path="brand-voice" element={<BrandVoiceSettings />} />
                <Route path="glossary" element={<GlossarySettings />} />
                <Route path="team" element={<TeamSettings />} />
              </Route>
              <Route path="/join/:code" element={<JoinTeamPage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <LanguageProvider>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <AppShell />
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </LanguageProvider>
  </QueryClientProvider>
);

export default App;
