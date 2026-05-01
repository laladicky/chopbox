import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import usePageTitle from "@/hooks/usePageTitle";

export default function ProfileEdit() {
  usePageTitle("ChopBox | Edit Profile");

  return (
    <div className="min-h-screen bg-[#fafafa] px-4 py-6">
      <div className="mx-auto max-w-md space-y-5">
        <header className="space-y-2">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-orange-500">
            Student Profile
          </p>
          <h1 className="text-3xl font-black tracking-tight text-zinc-950">
            Edit your details
          </h1>
          <p className="text-sm leading-6 text-zinc-500">
            Keep your contact and campus information current for smoother order handoffs.
          </p>
        </header>

        <Card className="rounded-3xl border-zinc-200 bg-white shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-zinc-950">
              Personal information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="fullName">Name</Label>
                <Input
                  id="fullName"
                  name="fullName"
                  placeholder="Your full name"
                  className="h-12 rounded-2xl"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  placeholder="024 000 0000"
                  className="h-12 rounded-2xl"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="campus">Campus</Label>
                <Input
                  id="campus"
                  name="campus"
                  placeholder="University of Cape Coast"
                  className="h-12 rounded-2xl"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="hallResidence">Hall / Residence</Label>
                <Input
                  id="hallResidence"
                  name="hallResidence"
                  placeholder="Kwame Nkrumah Hall"
                  className="h-12 rounded-2xl"
                />
              </div>

              <Button type="button" className="h-12 w-full rounded-2xl">
                Save Changes
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
