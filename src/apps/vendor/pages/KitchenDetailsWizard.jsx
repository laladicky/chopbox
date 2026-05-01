import { useState } from "react";
import { useNavigate } from "react-router-dom";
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
import { supabase } from "@/lib/supabase";

const operatingAreas = ["Ayensu", "Amamoma", "Apewosika", "Science", "Kwapro"];
const cuisineTypes = ["Local", "Fast Food", "Healthy", "Bakery/Pastry"];

const initialFormData = {
  business_name: "",
  contact_name: "",
  phone: "",
  email: "",
  campus: "University of Cape Coast",
  operating_area: "Ayensu",
  cuisine_type: "Local",
  business_description: "",
};

export default function KitchenDetailsWizard() {
  usePageTitle("ChopBox Vendor | Kitchen Details");

  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState(initialFormData);
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleFieldChange(event) {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function goToNextStep() {
    setError(null);
    setStep((current) => Math.min(current + 1, 3));
  }

  function goToPreviousStep() {
    setError(null);
    setStep((current) => Math.max(current - 1, 1));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const payload = {
      business_name: formData.business_name.trim(),
      contact_name: formData.contact_name.trim(),
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      campus: formData.campus,
      operating_area: formData.operating_area,
      cuisine_type: formData.cuisine_type,
      business_description: formData.business_description.trim() || null,
    };

    const requiredFields = [
      payload.business_name,
      payload.contact_name,
      payload.phone,
      payload.email,
      payload.campus,
      payload.operating_area,
      payload.cuisine_type,
    ];

    if (requiredFields.some((value) => !value)) {
      setError("Please complete all required kitchen details before submitting.");
      setIsSubmitting(false);
      return;
    }

    const { data, error: functionError } = await supabase.functions.invoke(
      "public-vendor-application-submit",
      { body: payload }
    );

    if (functionError) {
      setError(functionError.message);
      setIsSubmitting(false);
      return;
    }

    if (data?.error) {
      setError(data.error);
      setIsSubmitting(false);
      return;
    }

    navigate("/onboarding/success");
  }

  return (
    <div className="dark min-h-[calc(100vh-4rem)] bg-zinc-950 px-4 py-16 text-zinc-50 md:px-8">
      <div className="mx-auto flex max-w-5xl flex-col gap-8">
        <div className="flex max-w-2xl flex-col gap-3">
          <p className="text-sm font-medium text-zinc-400">Vendor onboarding</p>
          <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
            Tell us how your kitchen operates.
          </h1>
          <p className="text-base leading-7 text-zinc-400">
            Share the details ChopBox admins need to review your campus kitchen
            and prepare your vendor workspace.
          </p>
        </div>

        <Card className="border-zinc-800 bg-zinc-950/90 text-zinc-50 shadow-2xl">
          <CardHeader className="gap-6">
            <div className="flex flex-col gap-2">
              <CardTitle className="text-2xl font-semibold tracking-tight">
                Kitchen Details
              </CardTitle>
              <p className="text-sm leading-6 text-zinc-400">
                Step {step} of 3
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className={
                    item <= step
                      ? "h-2 rounded-full bg-zinc-50"
                      : "h-2 rounded-full bg-zinc-800"
                  }
                />
              ))}
            </div>
          </CardHeader>

          <CardContent>
            {error ? (
              <div className="mb-6 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="flex flex-col gap-8">
              {step === 1 ? (
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="business_name" className="text-zinc-200">
                      Business Name
                    </Label>
                    <Input
                      id="business_name"
                      name="business_name"
                      value={formData.business_name}
                      onChange={handleFieldChange}
                      placeholder="Campus Kitchen Co."
                      className="border-zinc-800 bg-zinc-900/80 text-zinc-50 placeholder:text-zinc-500"
                      required
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label htmlFor="contact_name" className="text-zinc-200">
                      Contact Name
                    </Label>
                    <Input
                      id="contact_name"
                      name="contact_name"
                      value={formData.contact_name}
                      onChange={handleFieldChange}
                      placeholder="Kitchen lead"
                      className="border-zinc-800 bg-zinc-900/80 text-zinc-50 placeholder:text-zinc-500"
                      required
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label htmlFor="phone" className="text-zinc-200">
                      Phone
                    </Label>
                    <Input
                      id="phone"
                      name="phone"
                      type="tel"
                      value={formData.phone}
                      onChange={handleFieldChange}
                      placeholder="0240000000"
                      className="border-zinc-800 bg-zinc-900/80 text-zinc-50 placeholder:text-zinc-500"
                      required
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label htmlFor="email" className="text-zinc-200">
                      Email
                    </Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleFieldChange}
                      placeholder="kitchen@campus.com"
                      className="border-zinc-800 bg-zinc-900/80 text-zinc-50 placeholder:text-zinc-500"
                      required
                    />
                  </div>
                </div>
              ) : null}

              {step === 2 ? (
                <div className="grid gap-5 md:grid-cols-3">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="campus" className="text-zinc-200">
                      Campus
                    </Label>
                    <Input
                      id="campus"
                      name="campus"
                      value={formData.campus}
                      onChange={handleFieldChange}
                      className="border-zinc-800 bg-zinc-900/80 text-zinc-50 placeholder:text-zinc-500"
                      required
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label htmlFor="operating_area" className="text-zinc-200">
                      Operating Area
                    </Label>
                    <select
                      id="operating_area"
                      name="operating_area"
                      value={formData.operating_area}
                      onChange={handleFieldChange}
                      className="h-9 w-full rounded-4xl border border-zinc-800 bg-zinc-900/80 px-3 py-1 text-sm text-zinc-50 outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {operatingAreas.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label htmlFor="cuisine_type" className="text-zinc-200">
                      Cuisine Type
                    </Label>
                    <select
                      id="cuisine_type"
                      name="cuisine_type"
                      value={formData.cuisine_type}
                      onChange={handleFieldChange}
                      className="h-9 w-full rounded-4xl border border-zinc-800 bg-zinc-900/80 px-3 py-1 text-sm text-zinc-50 outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {cuisineTypes.map((cuisine) => (
                        <option key={cuisine} value={cuisine}>
                          {cuisine}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : null}

              {step === 3 ? (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="business_description" className="text-zinc-200">
                    Business Description
                  </Label>
                  <textarea
                    id="business_description"
                    name="business_description"
                    value={formData.business_description}
                    onChange={handleFieldChange}
                    placeholder="Tell us what you cook, your busiest hours, and how you currently handle campus orders."
                    className="min-h-36 w-full resize-none rounded-3xl border border-zinc-800 bg-zinc-900/80 px-4 py-3 text-sm leading-6 text-zinc-50 outline-none transition-colors placeholder:text-zinc-500 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  />
                </div>
              ) : null}

              <div className="flex flex-col-reverse gap-3 border-t border-zinc-800 pt-6 sm:flex-row sm:items-center sm:justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  className="text-zinc-400 hover:text-zinc-50"
                  onClick={goToPreviousStep}
                  disabled={step === 1 || isSubmitting}
                >
                  Back
                </Button>

                {step < 3 ? (
                  <Button type="button" className="h-11 px-6" onClick={goToNextStep}>
                    Continue
                  </Button>
                ) : (
                  <Button type="submit" className="h-11 px-6" disabled={isSubmitting}>
                    {isSubmitting ? "Submitting..." : "Submit Application"}
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
