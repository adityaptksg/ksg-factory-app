"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LocateFixed } from "lucide-react";
import { toast } from "sonner";
import { updateFactorySettings } from "@/actions/settings";
import { getPosition } from "@/lib/geolocation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormLevelError, SubmitButton, type FormError } from "@/components/resources/form-bits";
import { useI18n, useMessage } from "@/components/i18n-provider";

/** A reading worse than this (typical for laptops without GPS) is shown for checking, not saved. */
const GOOD_ACCURACY_M = 100;

type Values = { latitude: string; longitude: string; radiusMeters: string; shiftStart: string; lateGraceMinutes: string };

export function FactorySettingsForm({
  settings,
}: {
  settings: { latitude: number | null; longitude: number | null; radiusMeters: number; shiftStart: string; lateGraceMinutes: number };
}) {
  const { t, f } = useI18n();
  const router = useRouter();
  const [values, setValues] = useState<Values>({
    latitude: settings.latitude?.toString() ?? "",
    longitude: settings.longitude?.toString() ?? "",
    radiusMeters: String(settings.radiusMeters),
    shiftStart: settings.shiftStart,
    lateGraceMinutes: String(settings.lateGraceMinutes),
  });
  const [error, setError] = useMessage<NonNullable<FormError>>();
  const [warning, setWarning] = useMessage<string>();
  const [locating, setLocating] = useState(false);
  const [pending, start] = useTransition();

  const bind = (key: keyof Values) => ({
    id: key,
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [key]: e.target.value })),
  });

  function save(next: Values, message: string) {
    setError(null);
    start(async () => {
      const res = await updateFactorySettings(next);
      if (!res.ok) {
        setError({ message: res.error, field: res.field });
        toast.error(res.error);
        return;
      }
      toast.success(message);
      router.refresh();
    });
  }

  async function locateFactory() {
    setError(null);
    setWarning(null);
    setLocating(true);
    try {
      const pos = await getPosition(t);
      const next = { ...values, latitude: pos.latitude.toFixed(6), longitude: pos.longitude.toFixed(6) };
      setValues(next);
      const accuracy = f.distance(pos.accuracy);
      if (pos.accuracy <= GOOD_ACCURACY_M) save(next, t.settings.located(accuracy));
      else {
        setWarning(
          t.settings.notAccurate(accuracy),
        );
      }
    } catch (err) {
      setError({ message: (err as Error).message });
    } finally {
      setLocating(false);
    }
  }

  const busy = pending || locating;
  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setWarning(null);
        save(values, t.settings.saved);
      }}
    >
      {settings.latitude == null && (
        <p className="text-sm text-amber-800">
          {t.settings.notSet}
        </p>
      )}
      <div>
        <Button type="button" variant="outline" size="lg" disabled={busy} onClick={locateFactory}>
          {locating ? <Loader2 className="animate-spin" aria-hidden /> : <LocateFixed aria-hidden />}
          {locating ? t.location.finding : t.settings.locate}
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field id="latitude" label={t.settings.latitude} error={error}>
          <Input {...bind("latitude")} inputMode="text" placeholder="-6.200000" autoComplete="off" />
        </Field>
        <Field id="longitude" label={t.settings.longitude} error={error}>
          <Input {...bind("longitude")} inputMode="text" placeholder="106.816666" autoComplete="off" />
        </Field>
        <Field id="radiusMeters" label={t.settings.radius} error={error}>
          <Input {...bind("radiusMeters")} type="number" min={20} max={5000} step={1} />
        </Field>
        <Field id="shiftStart" label={t.settings.shiftStart} error={error}>
          <Input {...bind("shiftStart")} type="time" />
        </Field>
        <Field id="lateGraceMinutes" label={t.settings.grace} error={error}>
          <Input {...bind("lateGraceMinutes")} type="number" min={0} max={240} step={1} />
        </Field>
      </div>
      {warning && <p role="alert" className="text-sm text-amber-800">{warning}</p>}
      <FormLevelError error={error} fields={["latitude", "longitude", "radiusMeters", "shiftStart", "lateGraceMinutes"]} />
      <div><SubmitButton pending={pending}>{t.common.save}</SubmitButton></div>
    </form>
  );
}
