import type { UserProfile } from "@/types/surftrack";
import { useState } from "react";
import { Save, Leaf, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/surftrack/page-header";
import { SpotCard } from "@/components/surftrack/spot-card";
import { useSurfTrack } from "@/hooks/use-surftrack";

import { EmptyState } from "@/components/surftrack/states";
export function ProfilePage() {
  const { account, profile, saveProfile, favorites, spots } = useSurfTrack();
  const [draft, setDraft] = useState<UserProfile & { firstName: string; lastName: string }>({
    ...profile,
    firstName: account?.firstName ?? "",
    lastName: account?.lastName ?? "",
  });
  const [saving, setSaving] = useState(false);
  return (
    <div className="container-wide page-content">
      <PageHeader
        eyebrow="MAKE YOURSELF AT HOME"
        title="Your corner of the coast."
        description="A little about you, your surfing, and what matters to you."
      />
      <div className="profile-layout">
        <aside>
          <div className="profile-avatar">
            {profile.name
              .split(" ")
              .map((s) => s[0])
              .join("")
              .slice(0, 2)}
          </div>
          <div>
            <h2 className="mt-4 text-xl font-bold">{profile.name}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{profile.location}</p>
            <span className="condition-pill mt-4">
              <Leaf className="size-3" />
              OCEAN ADVOCATE
            </span>
          </div>
        </aside>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (saving) return;
            setSaving(true);
            try {
              await saveProfile(draft);
              toast.success("Profile saved.");
            } catch (error) {
              toast.error((error as Error).message);
            } finally {
              setSaving(false);
            }
          }}
        >
          <h2 className="panel-title">The essentials</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="field">
              First name
              <input
                required
                value={draft.firstName}
                onChange={(e) => setDraft({ ...draft, firstName: e.target.value })}
              />
            </label>
            <label className="field">
              Last name
              <input
                required
                value={draft.lastName}
                onChange={(e) => setDraft({ ...draft, lastName: e.target.value })}
              />
            </label>
            <label className="field">
              Email address
              <input type="email" required value={draft.email} readOnly />
            </label>
            <label className="field">
              Home coastline
              <input
                value={draft.location}
                onChange={(e) => setDraft({ ...draft, location: e.target.value })}
              />
            </label>
            <label className="field">
              Surfing experience
              <select
                value={draft.level}
                onChange={(e) => setDraft({ ...draft, level: e.target.value })}
              >
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </label>
            <label className="field">
              Preferred units
              <select
                value={draft.units}
                onChange={(e) => setDraft({ ...draft, units: e.target.value })}
              >
                <option>Metric</option>
                <option>Imperial</option>
              </select>
            </label>
          </div>
          <h2 className="panel-title mt-9 flex items-center gap-2">
            <ShieldCheck className="size-4 text-primary" />
            Privacy & preferences
          </h2>
          <div className="setting-row">
            <div>
              <h3 className="text-sm font-medium">Public profile</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Preference preview only. No profile is published.
              </p>
            </div>
            <Switch
              aria-label="Public profile"
              checked={draft.publicProfile}
              onCheckedChange={(v) => setDraft({ ...draft, publicProfile: v })}
            />
          </div>
          <div className="setting-row">
            <div>
              <h3 className="text-sm font-medium">Contribute observations to research</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Allow your session activity and observations to be included in Surfrider research.
                Exports omit names and contact details.
              </p>
            </div>
            <Switch
              aria-label="Research consent"
              checked={draft.researchConsent}
              onCheckedChange={(v) => setDraft({ ...draft, researchConsent: v })}
            />
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Button type="submit" disabled={saving}>
              <Save />
              Save changes
            </Button>
          </div>
        </form>
      </div>
      <section className="mt-14 border-t border-border pt-9">
        <div className="section-heading">
          <div>
            <h2>Your familiar favorites.</h2>
            <p>The spots you’re always happy to return to.</p>
          </div>
        </div>
        {favorites.length ? (
          <div className="spot-grid">
            {spots
              .filter((s) => favorites.includes(s.id))
              .map((s) => (
                <SpotCard key={s.id} spot={s} />
              ))}
          </div>
        ) : (
          <EmptyState
            title="Your favorites are waiting to be found"
            message="Save a surf spot with its heart button."
          />
        )}
      </section>
    </div>
  );
}
