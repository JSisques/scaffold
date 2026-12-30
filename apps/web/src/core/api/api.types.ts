/* eslint-disable */
/* tslint:disable */
// @ts-nocheck
/*
 * ---------------------------------------------------------------
 * ## THIS FILE WAS GENERATED VIA SWAGGER-TYPESCRIPT-API        ##
 * ##                                                           ##
 * ## AUTHOR: acacode                                           ##
 * ## SOURCE: https://github.com/acacode/swagger-typescript-api ##
 * ---------------------------------------------------------------
 */

export interface AuthorizationResponseDto {
  /** The page of the provider to send the user to */
  url: string;
}

export interface AccessTokenResponseDto {
  accessToken: string;
}

export interface NoteCreatedRestResponseDto {
  /** @format uuid */
  id: string;
}

export interface NoteUpdatedRestResponseDto {
  /** @format uuid */
  id: string;
}

export interface NoteRestResponseDto {
  /** @format uuid */
  id: string;
  title: string;
  content: string;
  /** @format date-time */
  createdAt: string;
  version: number;
}

export interface NotePageRestResponseDto {
  items: NoteRestResponseDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface NoteReportRequestedRestResponseDto {
  jobId: string;
}

export interface RequestIssue {
  detail: string;
  /** Where it is in the body */
  pointer?: string;
  /** Its name in the query */
  parameter?: string;
  code?: string;
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
  code: string;
  errors?: RequestIssue[];
}

export interface SessionControllerSignInV1Payload {
  /** @minLength 1 */
  code: string;
  /** @minLength 1 */
  state: string;
}

export interface NoteControllerCreateV1Payload {
  title: string;
  content: string;
}

export interface NoteControllerUpdateV1Payload {
  title?: string;
  content?: string;
}
