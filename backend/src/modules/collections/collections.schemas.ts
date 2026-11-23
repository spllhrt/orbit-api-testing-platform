import { z } from "zod";
import { executeRequestSchema } from "../request-execution/request-execution.schemas.js";
import { HTTP_METHODS } from "../request-execution/request-execution.types.js";

const collectionName = z.string().trim().min(1).max(100);
const collectionDescription = z.string().trim().max(500).nullable();
const requestName = z.string().trim().min(1).max(100);

const requestConfig = z.object({
  method: z.enum(HTTP_METHODS),
  url: z.string().trim().min(1).max(2048),
  headers: z.record(z.string(), z.string()).default({}),
  body: z.string().optional(),
}).strict();

function validateRequestConfig(
  value: z.infer<typeof requestConfig>,
  context: z.RefinementCtx,
) {
  const result = executeRequestSchema.safeParse({
    method: value.method,
    url: value.url,
    headers: value.headers,
    ...(value.body === undefined ? {} : { body: value.body }),
  });
  if (!result.success) {
    for (const issue of result.error.issues) {
      context.addIssue({
        code: "custom",
        path: issue.path,
        message: issue.message,
      });
    }
  }
}

export const createCollectionSchema = z.object({
  name: collectionName,
  description: collectionDescription.optional(),
}).strict();

export const updateCollectionSchema = z.object({
  name: collectionName.optional(),
  description: collectionDescription.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "Provide at least one collection field to update.",
});

export const createSavedRequestSchema = z.object({
  name: requestName,
  ...requestConfig.shape,
}).strict().superRefine(validateRequestConfig);

export const updateSavedRequestSchema = z.object({
  name: requestName.optional(),
  method: requestConfig.shape.method.optional(),
  url: requestConfig.shape.url.optional(),
  headers: requestConfig.shape.headers.optional(),
  body: requestConfig.shape.body.nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "Provide at least one saved request field to update.",
}).superRefine((value, context) => {
  const parsed = { ...value };
  if (parsed.body === null) delete parsed.body;
  const baseline = {
    method: parsed.method ?? "GET",
    url: parsed.url ?? "https://validation.invalid/",
    headers: parsed.headers ?? {},
    ...(parsed.body === undefined ? {} : { body: parsed.body }),
  };
  validateRequestConfig(baseline, context);
});

export type CreateCollectionPayload = z.infer<typeof createCollectionSchema>;
export type UpdateCollectionPayload = z.infer<typeof updateCollectionSchema>;
export type CreateSavedRequestPayload = z.infer<typeof createSavedRequestSchema>;
export type UpdateSavedRequestPayload = z.infer<typeof updateSavedRequestSchema>;
