
import { Queue } from "bullmq";
import { redisConfig } from "../connection/redis.js";

const queue_names = {
    email: "email-queue",
}

const emailQueue = new Queue(queue_names.email, { connection: redisConfig });

export { emailQueue, queue_names };
