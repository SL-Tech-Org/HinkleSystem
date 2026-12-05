export enum Role {
    CUSTOMER = 'CUSTOMER',
    EMPLOYEE = 'EMPLOYEE',
    OWNER = 'OWNER'
}

export const portalPaths: Readonly<Record<Role, string>> = {
    [Role.CUSTOMER]: 'customer-portal',
    [Role.EMPLOYEE]: 'employee-portal',
    [Role.OWNER]: 'owner-portal'
};

export interface CurrentUserResponse {
    firebaseUid: string;
    role: Role;
}
