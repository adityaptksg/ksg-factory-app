import { z } from "zod";
import { MACHINE_TYPES } from "@/lib/db/schema";
import type { Messages } from "@/lib/i18n";
import { blankToNull, positive, text } from "./fields";

export const operationSchema = (t: Messages) =>
  z.object({
    name: text(t, t.lineBalance.opName),
    machineType: z.enum(MACHINE_TYPES, { error: t.validation.chooseMachineType }),
    workerId: z.preprocess(blankToNull, z.uuid(t.validation.chooseWorker).nullable()),
    secondsPerPiece: positive(t, t.validation.fields.time),
  });

export const sheetSettingsSchema = (t: Messages) =>
  z.object({
    shiftHours: positive(t, t.lineBalance.shiftHours).max(24, t.validation.max(t.lineBalance.shiftHours, 24)),
    efficiencyFactor: positive(t, t.lineBalance.efficiencyFactor).max(1, t.validation.max(t.lineBalance.efficiencyFactor, 1)),
  });
