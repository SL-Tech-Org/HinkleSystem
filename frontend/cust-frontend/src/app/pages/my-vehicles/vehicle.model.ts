export const VEHICLE_TYPES = [
    { value: 'CAR', label: 'Car' },
    { value: 'SUV', label: 'SUV' },
    { value: 'TRUCK', label: 'Truck' },
    { value: 'PICKUP_TRUCK', label: 'Pickup truck' },
] as const;

export type VehicleType = (typeof VEHICLE_TYPES)[number]['value'];

export interface VehicleRequest {
    label: string;
    vehicleType: VehicleType;
}

export interface SavedVehicle extends VehicleRequest {
    vehicleId: string;
}
