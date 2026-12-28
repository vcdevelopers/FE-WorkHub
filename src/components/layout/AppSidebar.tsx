import { useState, useEffect } from "react";
import { API_BASE } from "@/config";
import {
  LayoutDashboard,
  CalendarDays,
  CheckSquare,
  Users,
  MessageSquare,
  FileText,
  BookOpen,
  Kanban,
  ClipboardList,
  UserCircle,
  Award,
  Shield,
  Bot,
  Workflow,
  BarChart3,
  Settings,
  Palette,
  Plug,
  ChevronLeft,
  Sparkles,
  Clock,
  Activity,
  CheckCircle,
  GraduationCap,
  Mail
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useLocation, Link } from "react-router-dom";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { useBranding } from "@/context/BrandingContext";
import { PortalType } from "@/lib/auth-utils";
import { useAIAgent } from "@/context/AIAgentContext";

const getNavGroups = (portalType: PortalType) => {
  if (portalType === 'super_user') {
    return [
      {
        label: "Super Admin",
        items: [
          { title: "Dashboard", url: "/superadmin", icon: LayoutDashboard },
          { title: "Organizations", url: "/admin/organizations", icon: Kanban },
          { title: "Sites", url: "/admin/sites", icon: Plug },
          { title: "Billing", url: "/admin/billing", icon: FileText }
        ],
      }
    ];
  }

  const employeeGroups = [
    {
      label: "My Work",
      items: [
        { title: "Dashboard", url: "/", icon: LayoutDashboard },
        { title: "My Day", url: "/tasks/my-day", icon: CheckSquare },
        { title: "My Card", url: "/my-card", icon: FileText },
        { title: "Calendar", url: "/tasks/calendar", icon: CalendarDays },
        { title: "Inbox", url: "/inbox", icon: Mail },
        { title: "Projects", url: "/tasks/projects", icon: Kanban },
        { title: "Timeline", url: "/tasks/timeline", icon: BarChart3 },
        { title: "Resources", url: "/tasks/resources", icon: Users },
        { title: "Templates", url: "/tasks/templates", icon: ClipboardList },
        { title: "MOM", url: "/collaboration/moms", icon: FileText },
      ],
    },
    {
      label: "HRMS",
      items: [
        { title: "Attendance", url: "/hr/attendance", icon: CalendarDays },
        { title: "Regularization", url: "/hr/regularization", icon: CheckSquare },
        { title: "Leave Requests", url: "/hr/leaves", icon: FileText },
        { title: "Salary Slips", url: "/hr/payslips", icon: FileText },
      ],
    },
    {
      label: "Collaboration",
      items: [
        { title: "Team Chat", url: "/collaboration/chat", icon: MessageSquare },
        { title: "Docs & Notes", url: "/collaboration/docs", icon: FileText },
        { title: "Knowledge Base", url: "/collaboration/wiki", icon: BookOpen },
        { title: "My Boards", url: "/collaboration/boards", icon: Kanban },
        { title: "Learning Center", url: "/learning", icon: GraduationCap },
      ],
    },
    {
      label: "Services",
      items: [
        // { title: "HR Requests", url: "/hr/requests", icon: ClipboardList },
        { title: "Directory", url: "/hr/directory", icon: UserCircle },
        { title: "Recognition", url: "/hr/recognition", icon: Award },
        { title: "Policies", url: "/hr/policies", icon: Shield },
        // { title: "Attendance", url: "/hr/attendance", icon: Clock },
        { title: "Company Pulse", url: "/hr/company-pulse", icon: Activity },
      ],
    },
    {
      label: "AI & Automation",
      items: [
        { title: "Workflows", url: "/ai/workflows", icon: Workflow },
        { title: "Insights", url: "/ai/insights", icon: BarChart3 },
        { title: "AI Agents", url: "/ai/agents", icon: Bot },
      ],
    },
    {
      label: "Reports",
      items: [
        { title: "Employee Reports", url: "/reports", icon: BarChart3 },
      ],
    }
  ];

  if (portalType === 'site_admin') {
    return [
      ...employeeGroups,
      {
        label: "Site Admin",
        items: [
          { title: "Setup", url: "/admin/setup", icon: Settings },
          { title: "Branding", url: "/admin/branding", icon: Palette },
          { title: "Integrations", url: "/admin/integrations", icon: Plug },
          { title: "API Docs", url: "/api/docs", icon: FileText },
        ],
      }
    ];
  }

  return employeeGroups;
};

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const { portalType, accessRoutes, role, token } = useAuth();
  const { branding } = useBranding();
  const { openAgent } = useAIAgent();

  const rawNavGroups = getNavGroups(portalType);

  const navGroups = rawNavGroups.map(group => {
    const filteredItems = group.items.filter(item => {
      // Superadmin bypasses the restriction entirely
      if (portalType === 'super_user') {
        return true;
      }
      
      // Site admin / Admin roles bypass the restriction ONLY for admin routes
      const isAdminRole = portalType === 'site_admin' || role === 'admin' || role?.toLowerCase().includes('admin');
      if (isAdminRole && item.url.startsWith('/admin')) {
        return true;
      }
      
      if (!accessRoutes || accessRoutes.length === 0) return false; // Fallback

      // Check accessRoutes for this item.url
      let accessObj = accessRoutes.find((r: any) => r.site_name === item.url);
      if (!accessObj) {
        accessObj = accessRoutes.find((r: any) => r.site_name !== '/' && item.url.startsWith(r.site_name));
      }
      
      if (accessObj) {
        return accessObj.permissions?.view === true;
      }
      
      // Default deny if mapping not found
      return false;
    });
    
    return { ...group, items: filteredItems };
  }).filter(group => group.items.length > 0);


  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <SidebarHeader className={cn(collapsed ? "p-1.5 flex items-center justify-center" : "p-4")}>
        <div className={cn("flex items-center", collapsed ? "justify-center" : "gap-2.5")}>
          {branding?.logo ? (
            <img 
              src={branding.logo} 
              alt="Logo" 
              className={cn(
                "object-contain shrink-0 rounded-sm", 
                collapsed ? "h-9 w-9" : "h-11 w-auto max-w-[140px]"
              )} 
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg gradient-primary">
              <Sparkles className="h-5 w-5 text-primary-foreground" />
            </div>
          )}
          {!collapsed && (
            <div className="flex flex-col min-w-0">
              <span className="font-display text-sm font-bold text-sidebar-accent-foreground truncate">
                {branding?.companyName || "WorkHub"}
              </span>
              <span className="text-[11px] text-sidebar-foreground/60 truncate">
                {portalType === 'super_user' ? 'Super Admin Portal' : portalType === 'site_admin' ? 'Site Admin Portal' : 'Employee Portal'}
              </span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2">
        {navGroups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel className="text-[11px] uppercase tracking-wider text-sidebar-foreground/40 font-semibold">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const isActive = location.pathname === item.url;
                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        tooltip={item.title}
                        isActive={isActive}
                      >
                        {item.url === '/ai/agents' ? (
                          <button
                            onClick={openAgent}
                            className={cn(
                              "flex items-center gap-3 w-full rounded-md transition-colors px-2 py-1.5",
                              isActive && "bg-sidebar-accent text-sidebar-primary font-medium"
                            )}
                          >
                            <item.icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{item.title}</span>
                          </button>
                        ) : (
                          <NavLink
                            to={item.url}
                            end={item.url === "/"}
                            className={cn(
                              "flex items-center gap-3 w-full rounded-md transition-colors px-2 py-1.5",
                              isActive && "bg-sidebar-accent text-sidebar-primary font-medium"
                            )}
                            activeClassName="bg-sidebar-accent text-sidebar-primary font-medium"
                          >
                            <item.icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{item.title}</span>
                          </NavLink>
                        )}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      {/* Footer hidden per user request */}
      {/* <SidebarFooter className="p-3">
        {!collapsed && (
          <div className="rounded-lg bg-sidebar-accent/50 p-2.5 flex items-center justify-between">
            <p className="text-xs text-sidebar-foreground/60">WorkHub v2.4</p>
            <Link to="/api/docs" className="text-xs text-indigo-600 dark:text-indigo-400 font-medium hover:underline flex items-center gap-1">
              API Docs
            </Link>
          </div>
        )}
      </SidebarFooter> */}
    </Sidebar>
  );
}
