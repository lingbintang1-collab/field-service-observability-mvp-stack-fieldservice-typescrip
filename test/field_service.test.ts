import assert from "node:assert/strict";
import { chooseDispatchStatus, workOrderSchema } from "../src/field_service.ts";

const order = workOrderSchema.parse({
  work_order_id: "wo-1042",
  photo_urls: ["https://cdn.example.test/wo-1042-before.jpg"],
  dispatch_status: "assigned",
  technician_follow_up: "Confirm the replacement part at 16:00"
});

assert.equal(chooseDispatchStatus(order), "ready_for_dispatch");
assert.throws(() => workOrderSchema.parse({ ...order, photo_urls: [] }));
console.log("field-service decision test passed");
