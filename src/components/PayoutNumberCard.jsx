import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getMyPayoutNumber, saveMyPayoutNumber } from "@/services/payouts";

const NETWORKS = [
  { value: "MTN", label: "MTN" },
  { value: "VODAFONE", label: "Telecel (Vodafone)" },
  { value: "AIRTELTIGO", label: "AirtelTigo" },
];

export default function PayoutNumberCard() {
  const [saved, setSaved] = useState(null);
  const [network, setNetwork] = useState("MTN");
  const [number, setNumber] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;
    getMyPayoutNumber()
      .then((data) => {
        if (!isMounted) return;
        setSaved(data);
        setNetwork(data.momo_network ?? "MTN");
        setNumber(data.momo_number ?? "");
        setIsEditing(!data.momo_number);
      })
      .catch((loadError) => isMounted && setError(loadError.message));
    return () => {
      isMounted = false;
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    const digits = number.replace(/\D/g, "");

    if (!/^0\d{9}$/.test(digits)) {
      setError("Enter a 10-digit number that starts with 0.");
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      const data = await saveMyPayoutNumber(network, digits);
      setSaved(data);
      setNumber(data.momo_number);
      setIsEditing(false);
      toast.success("Payout number saved.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="rounded-[2rem] border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-black tracking-tight text-zinc-950 dark:text-white">Payout number</h2>
          <p className="mt-1 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            {saved?.momo_number && !isEditing
              ? `${NETWORKS.find((item) => item.value === saved.momo_network)?.label ?? saved.momo_network} · ${saved.momo_number}`
              : "The mobile money number your earnings are paid to. Check it carefully."}
          </p>
        </div>
        {saved?.momo_number && !isEditing ? (
          <Button type="button" variant="outline" className="rounded-full" onClick={() => setIsEditing(true)}>
            Change
          </Button>
        ) : null}
      </div>

      {saved && isEditing ? (
        <form onSubmit={handleSubmit} className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div className="space-y-2">
            <Label htmlFor="payout-network">Network</Label>
            <select
              id="payout-network"
              value={network}
              onChange={(event) => setNetwork(event.target.value)}
              className="h-12 w-full rounded-2xl border border-zinc-200 bg-white px-3 text-base font-semibold dark:border-zinc-700 dark:bg-zinc-950"
            >
              {NETWORKS.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="payout-number">Mobile money number</Label>
            <Input
              id="payout-number"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={number}
              onChange={(event) => setNumber(event.target.value)}
              placeholder="0241234567"
              className="h-12 rounded-2xl text-base font-semibold"
            />
          </div>
          <Button type="submit" disabled={isSaving} className="h-12 rounded-2xl bg-orange-500 px-6 font-black text-white hover:bg-orange-400">
            {isSaving ? <Loader2 className="size-4 animate-spin" /> : null}
            {isSaving ? "Saving" : "Save number"}
          </Button>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 sm:col-span-3">
            After a change, a person checks your payouts for 3 days to keep your money safe.
          </p>
        </form>
      ) : null}

      {error ? <p role="alert" className="mt-3 text-sm font-semibold text-red-600 dark:text-red-400">{error}</p> : null}
    </section>
  );
}
