import type { Page } from '@playwright/test';

export const exteriorWashId = 'a1000000-0000-4000-8000-000000000001';
export const interiorCleaningId = 'a1000000-0000-4000-8000-000000000002';
export const savedVehicleId = 'b1000000-0000-4000-8000-000000000001';

export interface AppointmentRequest {
    serviceId: string;
    vehicleId: string;
    startsAt: string;
}

interface AppointmentMockOptions {
    bookingStatus?: number;
    conflictOnFirstBooking?: boolean;
}

export async function mockAppointmentBookingApi(
    page: Page,
    options: AppointmentMockOptions = {},
) {
    const availabilityRequests: URL[] = [];
    const bookingRequests: AppointmentRequest[] = [];

    await page.route('**/api/customers/me/vehicles', (route) =>
        route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify([
                {
                    vehicleId: savedVehicleId,
                    label: 'Daily car',
                    vehicleType: 'CAR',
                },
            ]),
        }),
    );

    await page.route('**/api/appointments/availability/services', (route) =>
        route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify([
                {
                    id: exteriorWashId,
                    name: 'Exterior Wash',
                    summary: 'Hand wash the exterior.',
                    description: 'A detailed exterior hand wash.',
                    inclusions: ['Rinse the vehicle'],
                    durationMinutes: 20,
                    minDuration: 10,
                    maxDuration: 20,
                },
                {
                    id: interiorCleaningId,
                    name: 'Interior Cleaning',
                    summary: 'Clean the vehicle interior.',
                    description: 'A detailed interior clean.',
                    inclusions: ['Vacuum the vehicle'],
                    durationMinutes: 30,
                    minDuration: 20,
                    maxDuration: 30,
                },
            ]),
        }),
    );

    await page.route('**/api/appointments/availability?*', (route) => {
        const requestUrl = new URL(route.request().url());
        availabilityRequests.push(requestUrl);
        const date = requestUrl.searchParams.get('date')!;
        const serviceId = requestUrl.searchParams.get('serviceId')!;
        const durationMinutes = serviceId === exteriorWashId ? 20 : 30;
        const slotEndTime = (startMinute: number) => {
            const totalMinutes = 9 * 60 + startMinute + durationMinutes;
            const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
            const minutes = String(totalMinutes % 60).padStart(2, '0');
            return `${date}T${hours}:${minutes}:00`;
        };

        return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
                serviceId,
                date,
                durationMinutes,
                slots: [
                    {
                        startsAt: `${date}T09:00:00`,
                        endsAt: slotEndTime(0),
                        available: !(options.conflictOnFirstBooking && bookingRequests.length > 0),
                        availableCapacity: options.conflictOnFirstBooking && bookingRequests.length > 0 ? 0 : 1,
                    },
                    {
                        startsAt: `${date}T09:30:00`,
                        endsAt: slotEndTime(30),
                        available: options.conflictOnFirstBooking && bookingRequests.length > 0,
                        availableCapacity: options.conflictOnFirstBooking && bookingRequests.length > 0 ? 1 : 0,
                    },
                ],
            }),
        });
    });

    await page.route('**/api/appointments', async (route) => {
        const request = route.request().postDataJSON() as AppointmentRequest;
        bookingRequests.push(request);

        const simulatedStatus = options.conflictOnFirstBooking && bookingRequests.length === 1
            ? 409
            : options.bookingStatus;

        if (simulatedStatus && simulatedStatus !== 201) {
            return route.fulfill({
                status: simulatedStatus,
                contentType: 'application/json',
                body: JSON.stringify({ message: 'Booking failed' }),
            });
        }

        const [hour, minute] = request.startsAt.slice(11, 16).split(':').map(Number);
        const durationMinutes = request.serviceId === exteriorWashId ? 20 : 30;
        const endMinute = hour * 60 + minute + durationMinutes;
        const endsAt = `${request.startsAt.slice(0, 11)}${String(Math.floor(endMinute / 60)).padStart(2, '0')}:${String(endMinute % 60).padStart(2, '0')}:00`;

        return route.fulfill({
            status: 201,
            contentType: 'application/json',
            body: JSON.stringify({
                id: 10,
                ...request,
                endsAt,
                status: 'CONFIRMED',
            }),
        });
    });

    return { availabilityRequests, bookingRequests };
}