ALTER TABLE "booking_seats" ADD COLUMN "section_id" integer;--> statement-breakpoint
-- Written by hand: fills the column for the seats that are already booked, before it becomes required.
UPDATE "booking_seats" SET "section_id" = "seat_rows"."section_id" FROM "seats" JOIN "seat_rows" ON "seat_rows"."id" = "seats"."row_id" WHERE "seats"."id" = "booking_seats"."seat_id";--> statement-breakpoint
ALTER TABLE "booking_seats" ALTER COLUMN "section_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "is_hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "booking_seats" ADD CONSTRAINT "booking_seats_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bookings_paid_index" ON "bookings" USING btree ("event_id","paid_at","id") WHERE "bookings"."paid_at" is not null;