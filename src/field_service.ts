import { z } from "zod";
import { InfraiClient } from "./infrai_client.ts";

export const workOrderSchema = z.object({
  work_order_id: z.string().min(1),
  photo_urls: z.array(z.string().url()).min(1),
  dispatch_status: z.enum(["unassigned", "assigned", "en_route", "complete"]),
  technician_follow_up: z.string().min(1)
});

export type WorkOrder = z.infer<typeof workOrderSchema>;

export function chooseDispatchStatus(order: WorkOrder): "ready_for_dispatch" | "needs_photo_review" {
  return order.photo_urls.length > 0 ? "ready_for_dispatch" : "needs_photo_review";
}

export async function recordWorkOrder(input: unknown, client = new InfraiClient()) {
  const order = workOrderSchema.parse(input);
  const decision = chooseDispatchStatus(order);
  await client.ingestLog(`work order ${order.work_order_id}: ${decision}`, order);
  await client.reportMetric("field_service_work_order", 1, {
    work_order_id: order.work_order_id,
    dispatch_status: order.dispatch_status,
    decision
  });
  return { work_order_id: order.work_order_id, decision, technician_follow_up: order.technician_follow_up };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const order = JSON.parse(process.argv[2] ?? "{}");
  const client = new InfraiClient();
  recordWorkOrder(order, client).then((result) => console.log(JSON.stringify(result))).catch((error) => {
    if (error instanceof z.ZodError) console.error(error.issues);
    else console.error(error.message);
    process.exitCode = 1;
  });
}
