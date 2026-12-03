/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type Notification = {
    createdAt?: string;
    data?: string;
    groupName?: string;
    id?: number;
    kind?: string;
    read?: boolean;
    /**
     * SubjectAccessible is false once the deployment or database the notification is about is gone or the user may not open it.
     */
    subjectAccessible?: boolean;
    userId?: number;
};

