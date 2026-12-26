CREATE TYPE "public"."payment_status" AS ENUM('PENDING', 'FAILED', 'SUCCEEDED', 'AMOUNT_MISMATCH', 'REFUND_DUE');--> statement-breakpoint
CREATE TYPE "public"."webhook_outcome" AS ENUM('CONFIRMED', 'REFUND_DUE', 'AMOUNT_MISMATCH', 'FAILED', 'NO_CHANGE', 'UNKNOWN_PAYMENT');--> statement-breakpoint
CREATE TABLE "payments" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "payments_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"booking_id" uuid NOT NULL,
	"reference" text NOT NULL,
	"status" "payment_status" DEFAULT 'PENDING' NOT NULL,
	"problem" text,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "payments_reference_unique" UNIQUE("reference"),
	CONSTRAINT "payments_problem_matches_status" CHECK (("payments"."problem" is not null) = ("payments"."status" in ('AMOUNT_MISMATCH', 'REFUND_DUE')))
);
--> statement-breakpoint
CREATE TABLE "webhook_events" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "webhook_events_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"event_id" text NOT NULL,
	"type" text NOT NULL,
	"payment_reference" text NOT NULL,
	"amount_bdt" bigint NOT NULL,
	"raw_body" text NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	"outcome" "webhook_outcome" NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "paid_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payments_booking_id_index" ON "payments" USING btree ("booking_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payments_one_pending" ON "payments" USING btree ("booking_id") WHERE "payments"."status" = 'PENDING';--> statement-breakpoint
CREATE UNIQUE INDEX "payments_one_succeeded" ON "payments" USING btree ("booking_id") WHERE "payments"."status" = 'SUCCEEDED';--> statement-breakpoint
CREATE INDEX "webhook_events_event_id_index" ON "webhook_events" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "webhook_events_payment_reference_index" ON "webhook_events" USING btree ("payment_reference");--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_paid_at_matches_status" CHECK (("bookings"."paid_at" is not null) = ("bookings"."status" in ('PAID', 'PARTIALLY_CANCELLED', 'CANCELLED')));