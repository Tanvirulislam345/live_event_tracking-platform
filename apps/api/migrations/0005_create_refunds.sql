CREATE TABLE "refunds" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "refunds_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"booking_seat_id" integer NOT NULL,
	"refund_bps" integer NOT NULL,
	"amount_poisha" integer NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "refunds_booking_seat_id_unique" UNIQUE("booking_seat_id"),
	CONSTRAINT "refunds_bps_range" CHECK ("refunds"."refund_bps" between 0 and 10000),
	CONSTRAINT "refunds_amount_not_negative" CHECK ("refunds"."amount_poisha" >= 0)
);
--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_booking_seat_id_booking_seats_id_fk" FOREIGN KEY ("booking_seat_id") REFERENCES "public"."booking_seats"("id") ON DELETE no action ON UPDATE no action;