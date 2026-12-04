import { Link, useLocation } from "@tanstack/react-router";
import {
  Waves,
  ArrowUpRight,
  ChevronDown,
  LayoutDashboard,
  MapPin,
  Activity,
  ChartNoAxesCombined,
  UserRound,
  FlaskConical,
  Radio,
  Menu,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AuthPanel } from "@/features/auth";
import { toast } from "sonner";
import { useSurfTrack } from "@/hooks/use-surftrack";
const navigation = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/explore", label: "Explore spots", icon: MapPin },
  { to: "/buoys", label: "Buoys", icon: Radio },
  { to: "/history", label: "My sessions", icon: Activity },
  { to: "/statistics", label: "My impact", icon: ChartNoAxesCombined },
] as const;
export function AppLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { profile, account, loading, error, retry, logout, catalog } = useSurfTrack();
  const [menu, setMenu] = useState(false);
  const admin = pathname === "/admin" && account?.role === "ADMIN";
  const publicPage =
    pathname === "/" ||
    pathname === "/explore" ||
    pathname === "/buoys" ||
    pathname.startsWith("/spots/");
  let content = children;
  if (!publicPage && loading)
    content = (
      <p className="container-wide page-content" role="status">
        Loading your account…
      </p>
    );
  else if (!publicPage && error)
    content = (
      <div className="container-wide page-content" role="alert">
        {error.message} <Button onClick={retry}>Retry</Button>
      </div>
    );
  else if (!publicPage && !account) content = <AuthPanel />;
  else if (pathname === "/admin" && !admin)
    content = (
      <p className="container-wide page-content" role="alert">
        Administrator access required.
      </p>
    );
  else if (pathname !== "/" && pathname !== "/buoys" && catalog.isPending)
    content = (
      <p className="container-wide page-content" role="status">
        Loading surf spots…
      </p>
    );
  else if (pathname !== "/" && pathname !== "/buoys" && catalog.error)
    content = (
      <div className="container-wide page-content" role="alert">
        {catalog.error.message} <Button onClick={() => void catalog.refetch()}>Retry</Button>
      </div>
    );
  const signOut = () => void logout().catch((failure: Error) => toast.error(failure.message));
  return (
    <>
      <header className="site-header">
        <div className="container-wide flex h-full items-center justify-between gap-7">
          <Link to="/" className="brand" aria-label="ChadSurf home">
            <Waves strokeWidth={2.4} />
            <span>
              ChadSurf<span className="text-primary">.</span>
            </span>
          </Link>
          <nav className="desktop-nav flex items-center gap-8" aria-label="Main navigation">
            {admin ? (
              <>
                <Link to="/admin" className="nav-link active">
                  Research overview
                </Link>
                <Link to="/explore" className="nav-link">
                  Coastal locations
                </Link>
              </>
            ) : (
              navigation.map((n) => (
                <Link
                  key={n.to}
                  to={n.to}
                  className={`nav-link ${pathname.startsWith(n.to) ? "active" : ""}`}
                >
                  {n.label}
                </Link>
              ))
            )}
          </nav>
          <div className="desktop-actions flex items-center gap-5">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="text-muted-foreground">
                  <span className="size-1.5 rounded-full bg-primary" />
                  {account?.role === "ADMIN" ? "Researcher" : account ? "Surfer" : "Account"}
                  <ChevronDown className="size-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {account?.role === "ADMIN" && (
                  <DropdownMenuItem asChild>
                    <Link to="/admin">
                      <FlaskConical className="mr-2 size-4" />
                      Surfrider research
                    </Link>
                  </DropdownMenuItem>
                )}
                {account ? (
                  <DropdownMenuItem onSelect={signOut}>Sign out</DropdownMenuItem>
                ) : (
                  <DropdownMenuItem asChild>
                    <Link to="/profile">Sign in or register</Link>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="h-6 border-l border-border" />
            <Link
              to="/profile"
              title={profile.name || "Sign in or register"}
              aria-label={account ? "Profile and settings" : "Sign in or register"}
              className="flex size-9 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary"
            >
              {profile.name ? (
                profile.name
                  .split(" ")
                  .map((x) => x[0])
                  .join("")
                  .slice(0, 2)
              ) : (
                <UserRound className="size-4" />
              )}
            </Link>
          </div>
          <Button
            className="md:hidden"
            variant="ghost"
            size="icon"
            aria-label={menu ? "Close menu" : "Open menu"}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </Button>
        </div>
      </header>
      {menu && (
        <div className="absolute left-0 right-0 top-[68px] z-30 border-b border-border bg-card p-5 shadow-sm md:hidden">
          <nav className="flex flex-col gap-5">
            {navigation.map((n) => (
              <Link key={n.to} to={n.to} onClick={() => setMenu(false)} className="text-sm">
                {n.label}
              </Link>
            ))}
            <Link to="/profile" onClick={() => setMenu(false)}>
              Profile & settings
            </Link>
            {account?.role === "ADMIN" && (
              <Link to="/admin" onClick={() => setMenu(false)}>
                Surfrider research
              </Link>
            )}
            {account && (
              <Button variant="outline" onClick={signOut}>
                Sign out
              </Button>
            )}
            <Link to="/report" onClick={() => setMenu(false)}>
              Report an observation
            </Link>
          </nav>
        </div>
      )}
      <main>{content}</main>
      <footer className="site-footer">
        <div className="container-wide footer-inner">
          <div className="flex items-center gap-5">
            <Link to="/" className="brand text-xl">
              <Waves />
              ChadSurf.
            </Link>
            <span className="text-[11px] text-muted-foreground">
              An ocean of possibilities. A purpose in every session.
            </span>
          </div>
          <div className="flex items-center gap-6 text-xs text-muted-foreground">
            <Link to="/report" className="hover:text-primary">
              Make an observation
            </Link>
            <Link to="/admin" className="flex items-center gap-1 hover:text-primary">
              Surfrider research <ArrowUpRight className="size-3" />
            </Link>
            <a
              className="text-[10px]"
              href="https://open-meteo.com/en/docs/marine-weather-api#citation"
            >
              Forecasts: Open-Meteo &amp; model providers
            </a>
          </div>
        </div>
      </footer>
      <nav className="mobile-bottom" aria-label="Mobile navigation">
        {navigation.map((n) => (
          <Link key={n.to} to={n.to} className={pathname.startsWith(n.to) ? "active" : ""}>
            <n.icon />
            <span>
              {n.label === "Explore spots"
                ? "Explore"
                : n.label === "My sessions"
                  ? "Sessions"
                  : n.label === "My impact"
                    ? "Impact"
                    : n.label}
            </span>
          </Link>
        ))}
        <Link to="/profile" className={pathname === "/profile" ? "active" : ""}>
          <UserRound />
          <span>Profile</span>
        </Link>
      </nav>
    </>
  );
}
