import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { TopBar } from "./TopBar";
import { Button } from "@/components/ui/button";
import { Bot, Sparkles, Loader2 } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useAIAgent } from "@/context/AIAgentContext";
import { FloatingAIBubble } from "@/components/ui/FloatingAIBubble";

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoading } = useAuth();
  const { openAgent, toggleAgent, isAgentOpen } = useAIAgent();
  
  const isAIAssistantPage = location.pathname === "/ai/assistant";
  const path = location.pathname.replace(/\/$/, "") || "/";
  const publicPages = ["/login", "/register", "/forgot-password", "/home", "/privacy-policy", "/terms-of-service", "/api/docs", "/docs", "/api-docs"];
  const isAuthPage = publicPages.includes(path) || path.startsWith("/api/docs") || path.startsWith("/docs");

  if (isAuthPage) {
    return <div className={`min-h-screen w-full ${path.includes("docs") ? "bg-slate-950" : "bg-slate-50"}`}>{children}</div>;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 text-primary animate-spin" />
          <p className="text-sm text-slate-500 font-medium animate-pulse">Verifying session...</p>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <TopBar />
        <main className="flex-1 overflow-auto p-4 md:p-6 pb-24 relative">{children}</main>
      </SidebarInset>

      {/* Global AI Chatbot Draggable Floating Widget - Hidden when chat sheet is open */}
      {!isAIAssistantPage && !isAgentOpen && (
        <FloatingAIBubble onClick={toggleAgent}>
          <div
            className="h-14 w-14 rounded-full shadow-2xl bg-gradient-to-br from-indigo-500 via-purple-600 to-pink-500 hover:from-indigo-600 hover:to-pink-600 hover:scale-105 active:scale-95 transition-all p-0 flex items-center justify-center border-2 border-white/40 group relative cursor-inherit select-none touch-none pointer-events-none"
            title="AI Assistant (Drag anywhere or click to toggle)"
          >
            <Bot className="h-6 w-6 text-white group-hover:scale-110 transition-transform pointer-events-none" />
            <div className="absolute -top-1 -right-1 h-3.5 w-3.5 bg-emerald-400 rounded-full border-2 border-white animate-pulse pointer-events-none" />
            <Sparkles className="absolute -top-2.5 -left-1.5 h-4 w-4 text-yellow-300 animate-pulse delay-150 pointer-events-none" />
          </div>
        </FloatingAIBubble>
      )}
    </SidebarProvider>
  );
}
