import { useState, useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Leaf, Upload, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/surftrack/page-header";
import { SuccessState, SafetyNote } from "@/components/surftrack/states";
import { api } from "@/services/api";
import { dateLabel } from "@/utils/surftrack";
import { useSurfTrack } from "@/hooks/use-surftrack";
const steps = ["People", "Boats", "Environment", "Your day", "Review"];
const categories = [
  "Plastic & packaging",
  "Fishing gear",
  "Glass & metal",
  "Oil traces",
  "Unusual foam",
  "Unusual water color",
  "Other rubbish",
  "Other",
];
const productOptions = [
  "Sunscreen",
  "Perfume",
  "Deodorant",
  "Moisturizing cream",
  "Makeup",
  "Cigarettes",
  "Fertilizers",
  "Pesticides",
  "Paints",
  "Other",
];

export function ReportPage({
  spotId,
  sessionId,
}: {
  spotId: string | undefined;
  sessionId: string | undefined;
}) {
  const [step, setStep] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const { sessions, spots, refresh } = useSurfTrack();
  const eligible = sessions.filter((session) => !session.report);
  const [selected, setSelected] = useState(
    sessionId ?? eligible.find((session) => session.spotId === spotId)?.id ?? eligible[0]?.id ?? "",
  );
  const session = eligible.find((item) => item.id === selected);
  const spot = session?.spotId ?? spotId ?? "";
  const [swimmers, setSwimmers] = useState<number | null>(null);
  const [surfers, setSurfers] = useState<number | null>(null);
  const [participants, setParticipants] = useState<number | null>(null);
  const [fishing, setFishing] = useState<number | null>(null);
  const [leisure, setLeisure] = useState<number | null>(null);
  const [sailing, setSailing] = useState<number | null>(null);
  const [assessed, setAssessed] = useState(false);
  const [productAnswer, setProductAnswer] = useState("UNKNOWN");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [pollution, setPollution] = useState<string[]>([]);
  const [products, setProducts] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<{ name: string; url: string }[]>([]);
  const photoUrls = useRef<string[]>([]);

  useEffect(
    () => () => {
      photoUrls.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );
  const toggle = (value: string, values: string[], setter: (values: string[]) => void) =>
    setter(values.includes(value) ? values.filter((v) => v !== value) : [...values, value]);
  const numeric = (label: string, value: number | null, setter: (n: number | null) => void) => (
    <label className="field">
      {label}
      <input
        type="number"
        min="0"
        step="1"
        max={100000}
        placeholder="Unknown"
        value={value ?? ""}
        onChange={(e) => setter(e.target.value === "" ? null : e.target.valueAsNumber)}
      />
    </label>
  );
  const options = (values: string[], selected: string[], setter: (s: string[]) => void) => (
    <div className="option-grid">
      {values.map((v) => (
        <label key={v} className="option">
          <input
            type="checkbox"
            checked={selected.includes(v)}
            onChange={() => toggle(v, selected, setter)}
            className="accent-primary"
          />
          {v}
        </label>
      ))}
    </div>
  );
  const submit = async () => {
    if (!session || pending) return;
    setPending(true);
    setError("");
    try {
      await api(`sessions/${session.id}/environmental-report`, "POST", {
        swimmers,
        surfers,
        participants,
        fishing,
        leisure,
        sailing,
        assessed: assessed || pollution.length > 0,
        observations: pollution.map((category) => ({ category })),
        productAnswer,
        products: productAnswer === "SELECTED" ? products : [],
        notes,
      });
      setSubmitted(true);
      await refresh();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setPending(false);
    }
  };
  if (!submitted && !eligible.length)
    return (
      <div className="container-wide page-content">
        <PageHeader
          title="No sessions awaiting an observation"
          description="Finish a surf session before submitting an environmental report."
        />
        <Button asChild>
          <Link to="/session">Go to session tracker</Link>
        </Button>
      </div>
    );
  return (
    <div className="container-wide page-content">
      <div className="report-wrap">
        {submitted ? (
          <SuccessState
            title="A small observation. A meaningful contribution."
            message="Your report is saved with your surf session."
          >
            <Button asChild>
              <Link to="/dashboard">
                Back to your dashboard
                <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/history">View session history</Link>
            </Button>
          </SuccessState>
        ) : (
          <>
            <PageHeader
              eyebrow="EYES ON THE OCEAN"
              title="What did you notice?"
              description="A few moments of observation can make a difference for your coastline."
            />
            <label className="field">
              Completed session
              <select value={selected} onChange={(e) => setSelected(e.target.value)}>
                <option value="" disabled>
                  Select a completed session
                </option>
                {eligible.map((item) => (
                  <option key={item.id} value={item.id}>
                    {spots.find((location) => location.id === item.spotId)?.name ?? item.spotId} ·{" "}
                    {dateLabel(item.date)}
                  </option>
                ))}
              </select>
            </label>
            <div className="report-steps">
              {steps.map((s, i) => (
                <div key={s} className={`report-step ${i <= step ? "active" : ""}`}>
                  {i < step ? (
                    <Check className="mb-2 size-4" />
                  ) : (
                    <span className="mb-2 block">0{i + 1}</span>
                  )}
                  {s}
                </div>
              ))}
            </div>
            <section className="report-body">
              {step === 0 && (
                <>
                  <h2 className="panel-title">Who was enjoying the ocean?</h2>
                  <p className="mb-6 text-sm text-muted-foreground">
                    An estimate is fine. Count the people you could see.
                  </p>
                  <div className="grid gap-5 sm:grid-cols-2">
                    {numeric("Number of swimmers", swimmers, setSwimmers)}
                    {numeric("Number of surfers", surfers, setSurfers)}
                    {numeric("Other water sports participants", participants, setParticipants)}
                  </div>
                </>
              )}
              {step === 1 && (
                <>
                  <h2 className="panel-title">Boats on the water</h2>
                  <div className="grid gap-5 sm:grid-cols-2">
                    {numeric("Fishing boats", fishing, setFishing)}
                    {numeric("Leisure boats", leisure, setLeisure)}
                    {numeric("Sailing boats", sailing, setSailing)}
                  </div>
                </>
              )}
              {step === 2 && (
                <>
                  <h2 className="panel-title">Anything that didn’t belong?</h2>
                  <p className="mb-5 text-sm text-muted-foreground">
                    Select any visible pollution or confirm you looked and saw none.
                  </p>
                  {options(categories, pollution, setPollution)}
                  {!pollution.length && (
                    <label className="option mt-3">
                      <input
                        type="checkbox"
                        checked={assessed}
                        onChange={(e) => setAssessed(e.target.checked)}
                      />{" "}
                      I looked and saw none
                    </label>
                  )}
                  <div className="mt-6">
                    <SafetyNote />
                  </div>
                </>
              )}
              {step === 3 && (
                <>
                  <h2 className="panel-title">A little more about your day.</h2>
                  <p className="mb-4 text-sm text-muted-foreground">Which products did you use?</p>
                  <label className="field">
                    Product answer
                    <select
                      value={productAnswer}
                      onChange={(e) => setProductAnswer(e.target.value)}
                    >
                      <option value="UNKNOWN">Not recorded / unknown</option>
                      <option value="NONE">None</option>
                      <option value="DECLINED">Prefer not to answer</option>
                      <option value="SELECTED">Select products</option>
                    </select>
                  </label>
                  {productAnswer === "SELECTED" && options(productOptions, products, setProducts)}
                  <label className="field mt-6">
                    Additional observations
                    <textarea
                      rows={3}
                      value={notes}
                      placeholder="Anything else you noticed along the shore…"
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </label>
                  <div className="upload-zone mt-6">
                    <Upload className="mx-auto mb-3 size-5 text-primary" />
                    <label className="cursor-pointer text-sm font-medium text-primary">
                      Add photos
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="mt-3 block w-full text-xs"
                        aria-label="Upload observation photos"
                        onChange={(e) => {
                          const files = Array.from(e.target.files ?? []).filter((f) =>
                            f.type.startsWith("image/"),
                          );
                          photoUrls.current.forEach((url) => URL.revokeObjectURL(url));
                          const next = files.map((f) => ({
                            name: f.name,
                            url: URL.createObjectURL(f),
                          }));
                          photoUrls.current = next.map((p) => p.url);
                          setPhotos(next);
                        }}
                      />
                    </label>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      Local preview only · Images are not uploaded
                    </p>
                  </div>
                  {photos.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-3">
                      {photos.map((p) => (
                        <div className="relative" key={p.url}>
                          <img
                            src={p.url}
                            alt={p.name}
                            className="size-20 rounded-md object-cover"
                          />
                          <Button
                            variant="outline"
                            size="icon"
                            className="absolute -right-1 -top-1 size-6"
                            aria-label={`Remove ${p.name}`}
                            onClick={() => setPhotos((old) => old.filter((x) => x.url !== p.url))}
                          >
                            <X />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
              {step === 4 && (
                <>
                  <h2 className="panel-title">One last look.</h2>
                  <p className="mb-5 text-sm text-muted-foreground">
                    Review your observation before saving it.
                  </p>
                  <dl className="text-sm">
                    {[
                      ["Location", spots.find((item) => item.id === spot)?.name],
                      [
                        "People",
                        `${swimmers ?? "Unknown"} swimmers · ${surfers ?? "Unknown"} surfers · ${participants ?? "Unknown"} other participants`,
                      ],
                      [
                        "Boats",
                        `${fishing ?? "Unknown"} fishing · ${leisure ?? "Unknown"} leisure · ${sailing ?? "Unknown"} sailing`,
                      ],
                      [
                        "Visible pollution",
                        pollution.join(", ") ||
                          (assessed
                            ? "None visible — not a water safety assessment"
                            : "Not assessed"),
                      ],
                      [
                        "Products used",
                        productAnswer === "SELECTED"
                          ? products.join(", ")
                          : {
                              UNKNOWN: "Not recorded",
                              NONE: "None",
                              DECLINED: "Prefer not to answer",
                            }[productAnswer],
                      ],
                      ["Notes", notes || "No additional observations"],
                      ["Photos", `${photos.length} local preview${photos.length === 1 ? "" : "s"}`],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="grid grid-cols-[130px_1fr] gap-4 border-b border-border py-4"
                      >
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              )}
            </section>
            {error && (
              <p role="alert" className="mt-5">
                {error}
              </p>
            )}
            <div className="mt-8 flex items-center justify-between border-t border-border pt-6">
              <Button variant="outline" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
                <ArrowLeft />
                Back
              </Button>
              <span className="text-xs text-muted-foreground">Step {step + 1} of 5</span>
              {step < 4 ? (
                <Button onClick={() => setStep((s) => s + 1)}>
                  Continue
                  <ArrowRight />
                </Button>
              ) : (
                <Button
                  disabled={
                    pending || !session || (productAnswer === "SELECTED" && !products.length)
                  }
                  onClick={() => void submit()}
                >
                  <Leaf />
                  Save observation
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
