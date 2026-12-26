CREATE TYPE "public"."booking_status" AS ENUM('HELD', 'EXPIRED', 'RELEASED', 'PAID', 'PARTIALLY_CANCELLED', 'CANCELLED');--> statement-breakpoint
CREATE TABLE "booking_seats" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "booking_seats_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"booking_id" uuid NOT NULL,
	"seat_id" integer NOT NULL,
	"net_poisha" integer NOT NULL,
	"released_at" timestamp with time zone,
	CONSTRAINT "booking_seats_booking_seat_unique" UNIQUE("booking_id","seat_id"),
	CONSTRAINT "booking_seats_net_not_negative" CHECK ("booking_seats"."net_poisha" >= 0)
);
--> statement-breakpoint
CREATE TABLE "bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" integer NOT NULL,
	"customer_id" integer NOT NULL,
	"status" "booking_status" DEFAULT 'HELD' NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_fingerprint" text NOT NULL,
	"coupon_entered" text,
	"gross_poisha" integer NOT NULL,
	"seat_discount_poisha" integer NOT NULL,
	"seat_promotion_names" text[] NOT NULL,
	"subtotal_poisha" integer NOT NULL,
	"booking_discount_poisha" integer NOT NULL,
	"booking_promotion_name" text,
	"service_fee_poisha" integer NOT NULL,
	"vat_poisha" integer NOT NULL,
	"payable_poisha" integer NOT NULL,
	CONSTRAINT "bookings_customer_key_unique" UNIQUE("customer_id","idempotency_key"),
	CONSTRAINT "bookings_expires_after_creation" CHECK ("bookings"."expires_at" > "bookings"."created_at"),
	CONSTRAINT "bookings_subtotal_matches" CHECK ("bookings"."subtotal_poisha" = "bookings"."gross_poisha" - "bookings"."seat_discount_poisha"),
	CONSTRAINT "bookings_payable_whole_bdt" CHECK ("bookings"."payable_poisha" % 100 = 0)
);
--> statement-breakpoint
ALTER TABLE "booking_seats" ADD CONSTRAINT "booking_seats_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_seats" ADD CONSTRAINT "booking_seats_seat_id_seats_id_fk" FOREIGN KEY ("seat_id") REFERENCES "public"."seats"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "booking_seats_one_owner" ON "booking_seats" USING btree ("seat_id") WHERE "booking_seats"."released_at" is null;--> statement-breakpoint
CREATE INDEX "bookings_event_id_index" ON "bookings" USING btree ("event_id");