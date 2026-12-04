import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/surftrack/page-header";
import { useSurfTrack } from "@/hooks/use-surftrack";

export function AuthPanel() {
  const { authenticate } = useSurfTrack();
  const [register, setRegister] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setPending(true);
    setError("");
    try {
      await authenticate(register, fields);
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="container-wide page-content">
      <div className="report-wrap">
        <PageHeader title={register ? "Create your ChadSurf account" : "Sign in to ChadSurf"} />
        <form className="grid gap-4" onSubmit={submit}>
          {register && (
            <>
              <label className="field">
                First name
                <input name="firstName" autoComplete="given-name" required maxLength={80} />
              </label>
              <label className="field">
                Last name
                <input name="lastName" autoComplete="family-name" required maxLength={80} />
              </label>
            </>
          )}
          <label className="field">
            Email
            <input name="email" type="email" autoComplete="email" required maxLength={254} />
          </label>
          <label className="field">
            Password
            <input
              name="password"
              type="password"
              autoComplete={register ? "new-password" : "current-password"}
              required
              minLength={register ? 12 : 1}
              maxLength={256}
            />
          </label>
          {register && <p className="text-sm text-muted-foreground">Use at least 12 characters.</p>}
          {error && <p role="alert">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <Button disabled={pending}>{register ? "Register" : "Sign in"}</Button>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => {
                setRegister(!register);
                setError("");
              }}
            >
              {register ? "I already have an account" : "Create an account"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
