import { createNutritionLabelHandler } from '../_shared/nutrition-label-handler.ts'
declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (request: Request) => Promise<Response>): void
}
Deno.serve(
  createNutritionLabelHandler({
    env: (key) => Deno.env.get(key),
    log: (event) => console.log(JSON.stringify(event)),
  }),
)
