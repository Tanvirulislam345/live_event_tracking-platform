CREATE TABLE "tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_seat_id" integer NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "tickets_booking_seat_id_unique" UNIQUE("booking_seat_id")
);
--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_booking_seat_id_booking_seats_id_fk" FOREIGN KEY ("booking_seat_id") REFERENCES "public"."booking_seats"("id") ON DELETE no action ON UPDATE no action;