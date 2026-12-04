import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowDown,
  ArrowUpRight,
  Waves,
  Leaf,
  MapPin,
  MoveUpRight,
  Compass,
  HeartHandshake,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { images, spots, communityImpact } from "@/mock-data/surftrack";
import { SpotCard } from "@/components/surftrack/spot-card";
export function HomePage() {
  return (
    <>
      <section className="hero">
        <img
          className="hero-photo"
          src={images.ocean}
          alt="A surfer riding inside a luminous turquoise wave"
          fetchPriority="high"
        />
        <div className="container-wide hero-inner">
          <div className="eyebrow">
            <span className="h-px w-7 bg-seafoam" />
            FOR THE SURFER. FOR THE OCEAN.
          </div>
          <h1>
            Ride the waves.
            <br />
            Protect the ocean.
          </h1>
          <p className="hero-description">
            Find your next wave. Make every session count. A deeper connection to the ocean starts
            here.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="hero" size="lg">
              <Link to="/explore">
                Find your next wave
                <ArrowUpRight />
              </Link>
            </Button>
            <Button asChild variant="glass" size="lg">
              <Link to="/dashboard">
                Your surf dashboard
                <ArrowRight />
              </Link>
            </Button>
          </div>
          <div className="hero-tagline mt-9 flex items-center gap-3 text-xs">
            <div className="flex items-center -space-x-2">
              <span className="flex size-8 items-center justify-center rounded-full border-2 border-hero-foreground bg-ocean text-[9px]">
                JM
              </span>
              <span className="flex size-8 items-center justify-center rounded-full border-2 border-hero-foreground bg-primary text-[9px]">
                AL
              </span>
              <span className="flex size-8 items-center justify-center rounded-full border-2 border-hero-foreground bg-seafoam text-[9px] text-ocean">
                SK
              </span>
            </div>
            <span>Good waves. Greater purpose.</span>
          </div>
        </div>
        <div className="hero-footer">
          <div className="container-wide hero-footer-inner">
            <div className="hero-locator">
              <MapPin className="size-4" />
              <div>
                <p className="font-semibold">Somewhere between you and the ocean.</p>
                <p className="mt-1 text-hero-foreground/70">A new perspective on every session.</p>
              </div>
            </div>
            <a href="#coastline" className="hero-scroll">
              Discover what’s out there
              <ArrowDown className="size-4" />
            </a>
          </div>
        </div>
      </section>
      <div className="mission-strip">
        <div className="container-wide mission-inner">
          <div className="mission-item">
            <Waves />
            <span>Better sessions, from swell to shore</span>
          </div>
          <div className="mission-item">
            <Leaf />
            <span>Small observations. Lasting impact.</span>
          </div>
          <div className="mission-item">
            <HeartHandshake />
            <span>
              Inspired by the mission of <strong>Surfrider</strong>
            </span>
          </div>
        </div>
      </div>
      <section id="coastline" className="container-wide section">
        <div className="section-heading">
          <div>
            <div className="eyebrow mb-3 text-primary">
              <Compass className="size-3.5" />
              THE COAST IS CALLING
            </div>
            <h2>Find your kind of wave.</h2>
            <p>From familiar breaks to your next favorite spot.</p>
          </div>
          <Link
            to="/explore"
            className="flex items-center gap-2 text-sm font-semibold text-primary"
          >
            Explore all spots
            <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="spot-grid">
          {spots.slice(0, 3).map((s) => (
            <SpotCard key={s.id} spot={s} />
          ))}
        </div>
        <p className="mt-5 text-[10px] text-muted-foreground">
          Illustrative photography and simulated conditions · Not a live marine forecast
        </p>
      </section>
      <section className="impact-band">
        <div className="container-wide impact-layout">
          <div>
            <div className="eyebrow text-primary">
              <Leaf className="size-4" />
              MORE THAN A SURF SESSION
            </div>
            <h2>
              The ocean gives us a lot.
              <br />
              Let’s give something back.
            </h2>
            <p>
              Every session is an opportunity to notice, understand and protect our coastlines. Turn
              your time in the water into a contribution to a healthier ocean.
            </p>
            <Link
              to="/report"
              className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary"
            >
              Make your first observation
              <MoveUpRight className="size-4" />
            </Link>
          </div>
          <div>
            <div className="impact-stats">
              {communityImpact.map((s) => (
                <div key={s.label}>
                  <strong>{s.value}</strong>
                  <span>{s.label}</span>
                </div>
              ))}
            </div>
            <p className="mt-7 text-[10px] text-muted-foreground">
              Demonstration community figures, not real research results.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
