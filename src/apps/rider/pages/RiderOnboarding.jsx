import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Bike, Footprints, MapPin, Phone, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import usePageTitle from "@/hooks/usePageTitle";
import { getSession, getRiderProfile, completeRiderOnboarding } from "@/services/api";

const vehicleOptions = [
  { value: "bicycle", label: "Bicycle", icon: Bike },
  { value: "motorbike", label: "Motorbike", icon: Bike },
  { value: "on_foot", label: "On Foot", icon: Footprints },
];

const campusZones = ["Ayensu", "Science", "Old Site", "New Site", "Amamoma", "Kwapro"];

export default function RiderOnboarding() {
  usePageTitle("ChopBox Rider | Onboarding");

  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({
    phone: "",
    vehicle_type: "motorbike",
    primary_campus_zone: "Ayensu",
  });

  useEffect(() => {
    let isMounted = true;

    async function loadState() {
      try {
        const session = await getSession();

        if (!isMounted) return;

        setHasSession(Boolean(session));

        if (session) {
          const profile = await getRiderProfile();

          if (!isMounted) return;

          setIsVerified(Boolean(profile.is_verified));
          setForm({
            phone: profile.phone ?? "",
            vehicle_type: profile.vehicle_type ?? "motorbike",
            primary_campus_zone: profile.primary_campus_zone ?? profile.campus ?? "Ayensu",
          });
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not load onboarding.");
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadState();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      await completeRiderOnboarding(form);
      toast.success("Rider profile submitted for admin review.");
      navigate("/", { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit onboarding.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 text-white">
        <div className="size-10 animate-spin rounded-full border-4 border-zinc-800 border-t-orange-500" />
      </div>
    );
  }

  if (!hasSession) {
    return <Navigate to="/auth" replace />;
  }

  if (isVerified) {
    return <Navigate to="/" replace />;
  }

  return (
    <main className="min-h-screen bg-zinc-950 px-4 py-8 text-white">
      <section className="mx-auto flex max-w-5xl flex-col gap-6">
        <div className="rounded-[2rem] border border-white/10 bg-white/[0.05] p-6 shadow-2xl shadow-black/30">
          <p className="text-xs font-black uppercase tracking-[0.28em] text-orange-300">
            Rider Onboarding
          </p>
          <h1 className="mt-3 text-4xl font-black tracking-tight md:text-6xl">
            Tell us how you move.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">
            ChopBox operations reviews rider applications before enabling live delivery jobs.
          </p>
        </div>

        <Card className="rounded-[2rem] border-white/10 bg-white/[0.06] text-white shadow-2xl shadow-black/30">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-orange-500">
                <ShieldCheck className="size-6" />
              </div>
              <div>
                <CardTitle className="text-2xl font-black tracking-tight">
                  Logistics Profile
                </CardTitle>
                <p className="mt-1 text-sm text-zinc-400">
                  This information helps admins assign safe campus delivery capacity.
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="phone" className="text-zinc-200">
                  Phone Number
                </Label>
                <div className="relative">
                  <Phone className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
                  <Input
                    id="phone"
                    name="phone"
                    value={form.phone}
                    onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                    placeholder="0240000000"
                    required
                    className="h-13 rounded-2xl border-white/10 bg-zinc-950/70 pl-11 text-white placeholder:text-zinc-600"
                  />
                </div>
              </div>

              <div>
                <Label className="text-zinc-200">Vehicle Type</Label>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {vehicleOptions.map((option) => {
                    const Icon = option.icon;
                    const isSelected = form.vehicle_type === option.value;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setForm((current) => ({ ...current, vehicle_type: option.value }))}
                        className={`flex h-24 flex-col items-center justify-center gap-2 rounded-3xl border text-sm font-black transition ${
                          isSelected
                            ? "border-orange-400 bg-orange-500 text-white shadow-lg shadow-orange-500/20"
                            : "border-white/10 bg-zinc-950/60 text-zinc-300 hover:border-orange-400/50"
                        }`}
                      >
                        <Icon className="size-6" />
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="primary_campus_zone" className="text-zinc-200">
                  Primary Campus Zone
                </Label>
                <div className="relative">
                  <MapPin className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
                  <select
                    id="primary_campus_zone"
                    value={form.primary_campus_zone}
                    onChange={(event) => setForm((current) => ({ ...current, primary_campus_zone: event.target.value }))}
                    className="h-13 w-full rounded-2xl border border-white/10 bg-zinc-950/70 pl-11 pr-4 text-sm font-bold text-white outline-none transition focus:border-orange-400"
                  >
                    {campusZones.map((zone) => (
                      <option key={zone} value={zone}>
                        {zone}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-13 w-full rounded-2xl bg-orange-500 font-black text-white hover:bg-orange-400"
              >
                {isSubmitting ? "Submitting..." : "Submit for Review"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
