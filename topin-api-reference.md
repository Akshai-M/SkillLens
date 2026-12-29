# Topin API Documentation

This document provides a detailed specification of each endpoint, including request/response formats, parameters, required/optional fields, data types, and possible error responses. Use it as a reference for your ATS integration. It reflects the latest api_spec.json.

## Base Information

Base URL: https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations

Consumes: application/json

Produces: application/json

Authentication:

API Key (sent in request header as X-API-KEY)

## 1. Invite Candidates to Assessment

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/invite/assess/candidates/v1/`

### Summary

Invite one or more candidates to a published assessment.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| candidates_details | array of objects (CreateUserDetails) | Yes | An array of candidate details to be invited. |
| ├─ name | string | Yes | Candidate's name. |
| ├─ email | string | Yes | Candidate's email. |
| └─ phone_number | string | Yes | Candidate's phone number. |
| assessment_id | string (uuid) | Yes | The unique identifier for the assessment to which candidates are being invited. |

### Example Request Body

```json
{
  "candidates_details": [
    {
      "name": "Alice",
      "email": "alice@example.com",
      "phone_number": "+1-555-0100"
    },
    {
      "name": "Bob",
      "email": "bob@example.com",
      "phone_number": "+1-555-0101"
    }
  ],
  "assessment_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6"
}
```

### Success Response (200)

```json
{
  "failed_users_details": [
    {
      "phone_number": "string",
      "reason": "INVALID_PHONE_NUMBER"
    }
  ],
  "successfully_invited_users_count": 1
}
```

| Field | Type | Description |
|---|---|---|
| failed_users_details | array | List of details for users who could not be invited. |
| ├─ phone_number | string | The phone number that failed. |
| └─ reason | string | Reason for failure (INVALID_PHONE_NUMBER, INVALID_EMAIL, INVALID_NAME). |
| successfully_invited_users_count | integer | Total number of users who were successfully invited. |

### Error Responses (400)

```json
{
  "res_status": "INVALID_ASSESSMENT_ID",
  "http_status_code": 400,
  "response": "Invalid assessment ID"
}
```

### Possible res_status values for this endpoint:

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

BATCH_SIZE_EXCEEDED - Candidate details in the request body exceed the maximum allowed batch size (20).

GET_USER_PROFILE_FAILED - Failed to retrieve user profile server-side issue.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

ORG_ASSESSMENT_ALREADY_ENDED - Assessment has already ended by the time the request is made.

INSUFFICIENT_ORG_CREDITS - Organization does not have enough credits to invite the candidates.

ORG_ASSESS_INVITED_USERS_LIMIT_EXCEEDED - Invited users limit for the assessment has been exceeded (50,000 invited users per assessment).

## 2. Invite Candidates to Assessment by User IDs

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/invite/assess/candidates/v2/`

### Summary

Invite one or more existing candidates (identified by their user IDs) to a published assessment.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| candidate_user_ids | array of strings (uuid) | Yes | A list of existing candidate user IDs to be invited. |
| assessment_id | string (uuid) | Yes | The unique identifier for the assessment to which candidates are being invited. |

### Example Request Body

```json
{
  "candidate_user_ids": [
    "4ab85f64-5717-4562-b3fc-2c963f66abc9",
    "5bb95f64-5717-4562-b3fc-2c963f66def1"
  ],
  "assessment_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6"
}
```

### Success Response (200)

```json
{
  "failed_users_details": [
    {
      "user_id": "4ab85f64-5717-4562-b3fc-2c963f66abc9",
      "reason": "INVALID_USER_ID"
    }
  ],
  "successfully_invited_users_count": 1
}
```

| Field | Type | Description |
|---|---|---|
| failed_users_details | array | List of details for users who could not be invited. |
| ├─ user_id | string (uuid) | The user ID that failed. |
| └─ reason | string | Reason for failure (INVALID_USER_ID). |
| successfully_invited_users_count | integer | Total number of users who were successfully invited. |

### Error Responses (400)

```json
{
  "res_status": "INVALID_ASSESSMENT_ID",
  "http_status_code": 400,
  "response": "Invalid assessment ID"
}
```

### Possible res_status values for this endpoint:

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

BATCH_SIZE_EXCEEDED - Candidate IDs in the request body exceed the maximum allowed batch size (20).

GET_USER_PROFILE_FAILED - Failed to retrieve user profile server-side issue.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

ORG_ASSESSMENT_ALREADY_ENDED - Assessment has already ended by the time the request is made.

INSUFFICIENT_ORG_CREDITS - Organization does not have enough credits to invite the candidates.

ORG_ASSESS_INVITED_USERS_LIMIT_EXCEEDED - Invited users limit for the assessment has been exceeded (50,000 invited users per assessment).

## 3. Get Organization Assessments

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/org/assessments/get/v1/`

### Summary

Retrieve a paginated list of assessments for the organization, filtered by assessment status.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| assessments_status | string | Yes | Status of the assessments. One of SCHEDULED, IN_PROGRESS, COMPLETED. |

### URL Query Parameters

| Parameter | Type | Required? | Description |
|---|---|---|---|
| offset | integer | Yes | Starting index for the query result |
| limit | integer | Yes | Maximum number of records to return |

### Example Request

`POST`
`/org/assessments/get/v1/?offset=0&limit=10`

```json
{
  "assessments_status": "IN_PROGRESS"
}
```

### Success Response (200)

```json
{
  "assessments": [
    {
      "assessment_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
      "title": "string",
      "start_datetime": "string",
      "end_datetime": "string",
      "published_datetime": "string",
      "assessment_total_score": 0
    }
  ],
  "total_assessments_count": 1
}
```

| Field | Type | Description |
|---|---|---|
| assessments | array of OrgAssessmentDetails | List of assessment details matching the status and pagination criteria. |
| ├─ assessment_id | string (uuid) | Unique identifier of the assessment. |
| ├─ title | string | Title of the assessment. |
| ├─ start_datetime | string | Start date/time of the assessment. |
| ├─ end_datetime | string | End date/time of the assessment. |
| ├─ published_datetime | string | Date/time the assessment was published. |
| └─ assessment_total_score | number (float) | Maximum total score for the assessment. |
| total_assessments_count | integer | The total count of assessments (matching status and query parameters). |

### Error Responses (400)

```json
{
  "res_status": "INVALID_OFFSET_LIMIT",
  "http_status_code": 400,
  "response": "Offset or Limit parameters are invalid"
}
```

### Possible res_status values:

INVALID_OFFSET_LIMIT - Invalid offset or limit parameters provided. Max limit is 20 items per request.

## 4. Get Assessment Invited Candidates

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/assessment/invited/candidates/get/v1/`

### Summary

Retrieve a paginated list of candidates invited to a specific assessment.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| assessment_id | string (uuid) | Yes | Unique ID of the assessment. |

### URL Query Parameters

| Parameter | Type | Required? | Description |
|---|---|---|---|
| offset | integer | Yes | Starting index for the query result |
| limit | integer | Yes | Maximum number of records to return |

### Example Request

`POST`
`/assessment/invited/candidates/get/v1/?offset=0&limit=10`

```json
{
  "assessment_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6"
}
```

### Success Response (200)

```json
{
  "candidates_details": [
    {
      "user_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
      "name": "string",
      "email": "string",
      "phone_number": "string",
      "invited_on": "string"
    }
  ],
  "total_invited_candidates_count": 0
}
```

| Field | Type | Description |
|---|---|---|
| candidates_details | array of CandidateDetails | List of invited candidates. |
| ├─ user_id | string (uuid) | Unique ID of the candidate (optional). |
| ├─ name | string | Candidate's name. |
| ├─ email | string | Candidate's email. |
| ├─ phone_number | string | Candidate's phone number. |
| └─ invited_on | string | Date/time when this candidate was invited. |
| total_invited_candidates_count | integer | Total number of invited candidates for the assessment. |

### Error Responses (400)

```json
{
  "res_status": "INVALID_OFFSET_LIMIT",
  "http_status_code": 400,
  "response": "Offset or Limit parameters are invalid"
}
```

### Possible res_status values:

INVALID_OFFSET_LIMIT - Invalid offset or limit parameters provided. Max limit is 20 items per request.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

GET_USERS_PROFILE_FAILED - Failed to retrieve user profile server-side issue.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

## 5. Get Assessment Details

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/assessment/details/get/v1/`

### Summary

Retrieve detailed information about a specific assessment, along with aggregated candidate statistics (invited, in-progress, attempted, etc.).

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| assessment_id | string (uuid) | Yes | Unique identifier of assessment. |

### Example Request

```json
{
  "assessment_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6"
}
```

### Success Response (200)

```json
{
  "assessment_details": {
    "title": "string",
    "creation_datetime": "string",
    "published_datetime": "string",
    "start_datetime": "string",
    "end_datetime": "string",
    "total_score": 100,
    "duration_in_seconds": 3600,
    "status": "SCHEDULED",
    "assessment_link": "string",
    "content_tags": [
      "tag1",
      "tag2"
    ],
    "entity_profile_details": {
      "logo_url": "string",
      "name": "string"
    },
    "custom_properties": [
      {
        "key": "string",
        "value": "string"
      }
    ],
    "sections": [
      {
        "title": "string",
        "content_type": "string",
        "section_total_score": 50,
        "duration_in_seconds": 1800
      }
    ]
  },
  "candidates_stats": {
    "no_of_invited_candidates": 10,
    "no_of_in_progress_candidates": 2,
    "no_of_attempted_candidates": 5
  }
}
```

| Field | Type | Description |
|---|---|---|
| assessment_details | object (AssessmentDetails) | Detailed info about the assessment. |
| ├─ title | string | The assessment title. |
| ├─ creation_datetime | string | Date/time the assessment was created. |
| ├─ published_datetime | string | Date/time the assessment was published. |
| ├─ start_datetime | string | Assessment start date/time. |
| ├─ end_datetime | string | Assessment end date/time. |
| ├─ total_score | number (float) | Maximum total score for the assessment. |
| ├─ duration_in_seconds | integer | Duration of the assessment in seconds. |
| ├─ status | string | Assessment status (SCHEDULED, IN_PROGRESS, COMPLETED). |
| ├─ assessment_link | string | A link/URL to the assessment. |
| ├─ content_tags | array of strings | Tags associated with the assessment (optional). |
| ├─ entity_profile_details | object (EntityProfileDetails) | Organization/entity profile shown for the assessment. |
| │ ├─ logo_url | string | Logo URL of the entity. |
| │ └─ name | string | Name of the entity. |
| ├─ custom_properties | array of CustomProperty | Custom key/value properties for the assessment (optional). |
| │ ├─ key | string | Property key. |
| │ └─ value | string | Property value. |
| └─ sections | array | Section-level breakdown of the assessment (optional). |
| ├─ title | string | Section title. |
| ├─ content_type | string | Section content type. |
| ├─ section_total_score | number (float) | Maximum score for the section. |
| └─ duration_in_seconds | integer | Duration of the section in seconds. |
| candidates_stats | object (CandidatesStats) | High-level statistics for invited candidates. |
| ├─ no_of_invited_candidates | integer | Count of total invited candidates. |
| ├─ no_of_in_progress_candidates | integer | Count of candidates whose attempt is in progress. |
| └─ no_of_attempted_candidates | integer | Count of candidates who have attempted (completed or partially). |

### Error Responses (400)

```json
{
  "res_status": "INVALID_ASSESSMENT_ID",
  "http_status_code": 400,
  "response": "Assessment ID is invalid"
}
```

### Possible res_status values:

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

## 6. Get Assessment Stats

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/assessment/stats/get/v1/`

### Summary

Retrieve assessment statistics (average score, number of selected/rejected candidates, etc.) along with a minimal assessment overview and a list of candidate attempts.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| assessment_id | string (uuid) | Yes | Unique identifier of assessment. |

### Example Request

```json
{
  "assessment_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6"
}
```

### Success Response (200)

```json
{
  "assessment_details": {
    "title": "string",
    "assessment_total_score": 100,
    "duration_in_seconds": 3600,
    "status": "IN_PROGRESS"
  },
  "assessment_stats": {
    "no_of_invited_candidates": 10,
    "no_of_in_progress_candidates": 3,
    "no_of_attempted_candidates": 5,
    "average_score": 75,
    "no_of_candidates_shortlisted": 2,
    "no_of_candidates_rejected": 1,
    "report_link": "string",
    "checked_in_users_count": 8
  },
  "candidates_attempt_details": [
    {
      "candidate_id": "string",
      "status": "ATTEMPTED",
      "user_total_score": 70
    }
  ]
}
```

| Field | Type | Description |
|---|---|---|
| assessment_details | object (AssessmentMinimalDetails) | Minimal details about the assessment. |
| ├─ title | string | Assessment title. |
| ├─ assessment_total_score | number (float) | Maximum total score. |
| ├─ duration_in_seconds | integer | Duration of the assessment in seconds. |
| └─ status | string | Assessment status (SCHEDULED, IN_PROGRESS, COMPLETED). |
| assessment_stats | object (AssessmentStats) | Various stats about the assessment's progress/results. |
| ├─ no_of_invited_candidates | integer | Total invited candidates. |
| ├─ no_of_in_progress_candidates | integer | Candidates currently taking the assessment. |
| ├─ no_of_attempted_candidates | integer | Candidates who completed or attempted the assessment. |
| ├─ average_score | number (float) | Average score of all attempted candidates. |
| ├─ no_of_candidates_shortlisted | integer | Number of candidates who have been shortlisted (if applicable). |
| ├─ no_of_candidates_rejected | integer | Number of candidates who have been rejected (if applicable). |
| ├─ report_link | string | A link to a summarized report. |
| └─ checked_in_users_count | integer | Number of candidates who have checked in. |
| candidates_attempt_details | array of CandidateAttemptDetails | A list of partial attempt data for each candidate in the assessment. |
| ├─ candidate_id | string | Candidate's unique ID. |
| ├─ status | string | Attempt status (YET_TO_START, ATTEMPTED, IN_PROGRESS, NOT_ATTEMPTED, SELECTED, REJECTED). |
| └─ user_total_score | number (float) | Candidate's total score (if completed). |

### Error Responses (400)

```json
{
  "res_status": "INVALID_ASSESSMENT_ID",
  "http_status_code": 400,
  "response": "Assessment ID is invalid"
}
```

### Possible res_status values:

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

## 7. Get Candidates Attempt Stats

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/assessment/candidates/attempt/stats/get/v1/`

### Summary

Retrieve attempt statistics for specific candidates within a given assessment.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| assessment_id | string (uuid) | Yes | Unique ID of the assessment. |
| candidate_ids | array of strings (uuid) | Yes | A list of candidate IDs for which stats are requested. |

### Example Request

```json
{
  "assessment_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "candidate_ids": [
    "4ab85f64-5717-4562-b3fc-2c963f66abc9",
    "5bb95f64-5717-4562-b3fc-2c963f66def1"
  ]
}
```

### Success Response (200)

```json
{
  "candidate_attempt_stats": [
    {
      "candidate_id": "string",
      "name": "string",
      "email": "string",
      "phone_number": "string",
      "invited_on": "string",
      "status": "IN_PROGRESS",
      "user_total_score": 0,
      "user_trust_score": 0,
      "assessment_total_score": 100,
      "time_spent_in_seconds": 0,
      "report_link": "string",
      "exited_by": "EXITED_BY_USER",
      "exited_at": "string",
      "is_checked_in": true,
      "section_details": [
        {
          "title": "string",
          "section_type": "CODING",
          "attempt_status": "YET_TO_START",
          "user_score": 0,
          "section_total_score": 50,
          "time_spent_in_seconds": 0,
          "attempt_end_reason": "string",
          "exam_id": "string",
          "exam_attempt_id": "string",
          "trait_details": [
            {
              "trait_name": "string",
              "attempt_score": 0,
              "max_score": 0
            }
          ]
        }
      ],
      "proctor_details": {
        "user_face_not_detected_count": 0,
        "multiple_faces_detected_count": 0,
        "user_inactive_warnings_count": 0,
        "audio_violation_count": 0,
        "is_fullscreen_violated": false,
        "is_dual_monitors_detected": false,
        "total_resume_count": 0
      }
    }
  ]
}
```

| Field | Type | Description |
|---|---|---|
| candidate_attempt_stats | array of CandidateAttemptStatsDetails | Statistics and details for each requested candidate. |
| ├─ candidate_id | string | Unique ID of the candidate. |
| ├─ name | string | Candidate's name. |
| ├─ email | string | Candidate's email. |
| ├─ phone_number | string | Candidate's phone number. |
| ├─ invited_on | string | When the candidate was invited. |
| ├─ status | string | Candidate's attempt status (YET_TO_START, ATTEMPTED, IN_PROGRESS, NOT_ATTEMPTED, SELECTED, REJECTED). |
| ├─ user_total_score | number (float) | Candidate's total score (if completed). |
| ├─ user_trust_score | integer | Candidate's trust/integrity score. |
| ├─ assessment_total_score | number (float) | Maximum total score for the assessment. |
| ├─ time_spent_in_seconds | integer | How many seconds the candidate spent on the assessment. |
| ├─ report_link | string | A link to the detailed attempt report. |
| ├─ exited_by | string | Who ended the attempt (EXITED_BY_ADMIN, EXITED_BY_USER). |
| ├─ exited_at | string | When the attempt was exited. |
| ├─ is_checked_in | boolean | Whether the candidate checked in. |
| ├─ section_details | array of CandidateAttemptSectionDetails | Details on each section of the assessment. |
| │ ├─ title | string | Section title. |
| │ ├─ section_type | string | Section type (CODE_ANALYSIS, CODING, SQL_CODING, PRIMITIVE_CODING, HTML_CODING, IDE_BASED_CODING). |
| │ ├─ attempt_status | string | Section attempt status (YET_TO_START, ATTEMPTED, IN_PROGRESS, NOT_ATTEMPTED). |
| │ ├─ user_score | number (float) | Score achieved in this section. |
| │ ├─ section_total_score | number (float) | Maximum score for this section. |
| │ ├─ time_spent_in_seconds | integer | Time spent in this section. |
| │ ├─ attempt_end_reason | string | Reason for ending the section attempt (if any). |
| │ ├─ exam_id | string | Exam ID of the section. |
| │ ├─ exam_attempt_id | string | Exam attempt ID of the section. |
| │ └─ trait_details | array | Trait-level score breakdown for the section. |
| │   ├─ trait_name | string | Name of the trait. |
| │   ├─ attempt_score | number (float) | Score achieved for the trait. |
| │   └─ max_score | number (float) | Maximum score for the trait. |
| └─ proctor_details | object (CandidateAttemptProctorDetailsDetails) | Proctoring-related data. |
| ├─ user_face_not_detected_count | integer | Number of times the candidate's face was not detected. |
| ├─ multiple_faces_detected_count | integer | Number of times more than one face was detected. |
| ├─ user_inactive_warnings_count | integer | Number of inactivity warnings. |
| ├─ audio_violation_count | integer | Number of audio violations detected. |
| ├─ is_fullscreen_violated | boolean | Whether fullscreen was violated. |
| ├─ is_dual_monitors_detected | boolean | Whether dual monitors were detected. |
| └─ total_resume_count | integer | Number of times the attempt was resumed. |

### Error Responses (400)

```json
{
  "res_status": "BATCH_SIZE_EXCEEDED",
  "http_status_code": 400,
  "response": "Too many candidate IDs in the request"
}
```

### Possible res_status values:

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

BATCH_SIZE_EXCEEDED - Candidate IDs in the request body exceed the maximum allowed batch size (20).

ORG_ASSESSMENT_NOT_STARTED - Assessment has not started by the time the request is made.

## 8. Get User Attempt Integrity Violation Logs

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/org_assess/user/attempt/integrity/violation/logs/get/`

### Summary

Retrieve a paginated list of integrity violation logs (with signed media URLs) for a candidate's assessment attempt.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| org_assess_id | string (uuid) | Yes | Unique ID of the assessment. |
| attempt_user_id | string (uuid) | Yes | Unique ID of the candidate whose attempt is queried. |

### URL Query Parameters

| Parameter | Type | Required? | Description |
|---|---|---|---|
| limit | integer | Yes | Maximum number of records to return |
| offset | integer | Yes | Starting index for the query result |

### Example Request

`POST`
`/org_assess/user/attempt/integrity/violation/logs/get/?offset=0&limit=10`

```json
{
  "org_assess_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "attempt_user_id": "4ab85f64-5717-4562-b3fc-2c963f66abc9"
}
```

### Success Response (200)

```json
{
  "integrity_violation_logs": [
    {
      "signed_media_url": "string",
      "media_type": "IMAGE",
      "creation_datetime": "string",
      "integrity_violation_reason": "FACE_NOT_DETECTED",
      "order": 1,
      "metadata_str": "string"
    }
  ],
  "total_integrity_violated_logs_count": 1
}
```

| Field | Type | Description |
|---|---|---|
| integrity_violation_logs | array | List of integrity violation log entries. |
| ├─ signed_media_url | string | Presigned URL to the violation media. |
| ├─ media_type | string | Media type (AUDIO, IMAGE). |
| ├─ creation_datetime | string | When the log was created. |
| ├─ integrity_violation_reason | string | Reason (MULTIPLE_FACES_DETECTED, FACE_NOT_DETECTED, AUDIO_VIOLATION_DETECTED, INCIDENT_DETECTED). |
| ├─ order | integer | Ordering index of the log. |
| └─ metadata_str | string | Additional metadata (stringified). |
| total_integrity_violated_logs_count | integer | Total count of integrity violation logs. |

### Error Responses (400)

```json
{
  "res_status": "INVALID_ASSESSMENT_ID",
  "http_status_code": 400,
  "response": "Assessment ID is invalid"
}
```

### Possible res_status values:

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

INVALID_ATTEMPT_USER_ID - Invalid attempt user ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

PROCTOR_IMAGES_EXPIRED - The proctor media has expired.

ORG_ASSESSMENT_NOT_STARTED - Assessment has not started by the time the request is made.

INVALID_OFFSET_LIMIT - Invalid offset or limit parameters provided.

## 9. Get User Attempt Session Manifest

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/org_assess/user/attempt/session_manifest/get/`

### Summary

Retrieve the session recording manifest (presigned chunk URLs) for a candidate's exam attempt.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| org_assess_id | string (uuid) | Yes | Unique ID of the assessment. |
| attempt_user_id | string (uuid) | Yes | Unique ID of the candidate whose attempt is queried. |
| exam_id | string (uuid) | Yes | Unique ID of the exam within the assessment. |

### Example Request

```json
{
  "org_assess_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "attempt_user_id": "4ab85f64-5717-4562-b3fc-2c963f66abc9",
  "exam_id": "5bb95f64-5717-4562-b3fc-2c963f66def1"
}
```

### Success Response (200)

```json
{
  "chunk_urls": [
    "string"
  ]
}
```

| Field | Type | Description |
|---|---|---|
| chunk_urls | array of strings | Presigned URLs for the session recording chunks. |

### Error Responses (400)

```json
{
  "res_status": "USER_SESSION_RECORDINGS_NOT_FOUND",
  "http_status_code": 400,
  "response": "User session recordings not found"
}
```

### Possible res_status values:

USER_SESSION_RECORDINGS_NOT_FOUND - No session recordings found for the user.

USER_SESSION_RECORDINGS_EMPTY - Session recordings exist but are empty.

USER_HAS_NOT_ATTEMPTED_EXAM - The user has not attempted the exam.

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

ORG_ASSESSMENT_NOT_STARTED - Assessment has not started by the time the request is made.

SESSION_MANIFEST_EXPIRED - The session manifest has expired.

## 10. Get User Attempt Camera Recording Manifest

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/org_assess/user/attempt/camera_recording_manifest/get/`

### Summary

Retrieve the camera recording manifest (presigned chunk URLs) for a candidate's exam attempt.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| org_assess_id | string (uuid) | Yes | Unique ID of the assessment. |
| attempt_user_id | string (uuid) | Yes | Unique ID of the candidate whose attempt is queried. |
| exam_attempt_id | string (uuid) | Yes | Unique ID of the exam attempt. |

### Example Request

```json
{
  "org_assess_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "attempt_user_id": "4ab85f64-5717-4562-b3fc-2c963f66abc9",
  "exam_attempt_id": "5bb95f64-5717-4562-b3fc-2c963f66def1"
}
```

### Success Response (200)

```json
{
  "chunk_urls": [
    "string"
  ]
}
```

| Field | Type | Description |
|---|---|---|
| chunk_urls | array of strings | Presigned URLs for the camera recording chunks. |

### Error Responses (400)

```json
{
  "res_status": "USER_CAMERA_RECORDINGS_NOT_FOUND",
  "http_status_code": 400,
  "response": "User camera recordings not found"
}
```

### Possible res_status values:

USER_CAMERA_RECORDINGS_NOT_FOUND - No camera recordings found for the user.

USER_CAMERA_RECORDINGS_EMPTY - Camera recordings exist but are empty.

INVALID_ATTEMPT_USER_ID - Invalid attempt user ID provided in request body.

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

ORG_ASSESSMENT_NOT_STARTED - Assessment has not started by the time the request is made.

CAMERA_RECORDING_MANIFEST_EXPIRED - The camera recording manifest has expired.

## 11. Get Exam Attempt Tag Group Details

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/org_assess/user/attempt/exam/tag_group_details/get/`

### Summary

Retrieve tag-group level score breakdown for a candidate's exam attempt.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| org_assess_id | string (uuid) | Yes | Unique ID of the assessment. |
| exam_id | string (uuid) | Yes | Unique ID of the exam within the assessment. |
| exam_attempt_id | string (uuid) | Yes | Unique ID of the exam attempt. |

### Example Request

```json
{
  "org_assess_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "exam_id": "5bb95f64-5717-4562-b3fc-2c963f66def1",
  "exam_attempt_id": "6cc05f64-5717-4562-b3fc-2c963f66ghi2"
}
```

### Success Response (200)

```json
{
  "tag_group_attempts": [
    {
      "tag_group": [
        "string"
      ],
      "user_score": 0,
      "total_score": 0,
      "user_score_accuracy_percentage": 0
    }
  ]
}
```

| Field | Type | Description |
|---|---|---|
| tag_group_attempts | array | Tag-group level attempt results. |
| ├─ tag_group | array of strings | The set of tags in this group. |
| ├─ user_score | number (float) | Score achieved for this tag group. |
| ├─ total_score | number (float) | Maximum score for this tag group. |
| └─ user_score_accuracy_percentage | integer | Accuracy percentage for this tag group. |

### Error Responses (400)

```json
{
  "res_status": "INVALID_EXAM_ID",
  "http_status_code": 400,
  "response": "Exam ID is invalid"
}
```

### Possible res_status values:

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

INVALID_EXAM_ID - Invalid exam ID provided in request body.

INVALID_EXAM_ATTEMPT_ID - Invalid exam attempt ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

## 12. Get Coding Questions Summary

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/org_assess/user/attempt/exam/coding_questions_summary/get/`

### Summary

Retrieve a summary of coding questions and the candidate's submission status for an exam attempt.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| org_assess_id | string (uuid) | Yes | Unique ID of the assessment. |
| attempt_user_id | string (uuid) | Yes | Unique ID of the candidate. |
| exam_attempt_id | string (uuid) | Yes | Unique ID of the exam attempt. |

### Example Request

```json
{
  "org_assess_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "attempt_user_id": "4ab85f64-5717-4562-b3fc-2c963f66abc9",
  "exam_attempt_id": "6cc05f64-5717-4562-b3fc-2c963f66ghi2"
}
```

### Success Response (200)

```json
[
  {
    "question_id": "string",
    "question_number": 1,
    "question_status": "COMPLETED",
    "short_text": "string",
    "difficulty": "EASY",
    "test_cases_summary": {
      "total_test_cases_count": 10,
      "passed_test_cases_count": 8
    },
    "applicable_languages": [
      "PYTHON",
      "JAVA"
    ],
    "latest_user_submission_score": 0,
    "max_question_score": 10,
    "is_answer_seen": false,
    "show_solution": false,
    "show_code_complexity": false,
    "feature_flags_str": "string",
    "plagiarism_match_score": 0
  }
]
```

| Field | Type | Description |
|---|---|---|
| (array item) | CodingQuestionSummary | Summary of a single coding question. |
| ├─ question_id | string | Unique ID of the question. |
| ├─ question_number | integer | Ordinal number of the question. |
| ├─ question_status | string | Status (NOT_ATTEMPTED, ATTEMPT_STARTED, ATTEMPT_SUBMITTED, COMPLETED). |
| ├─ short_text | string | Short description of the question. |
| ├─ difficulty | string | Difficulty (EASY, MEDIUM, HARD). |
| ├─ test_cases_summary | object | Test case counts. |
| │ ├─ total_test_cases_count | integer | Total number of test cases. |
| │ └─ passed_test_cases_count | integer | Number of passed test cases. |
| ├─ applicable_languages | array of strings | Allowed coding languages for the question. |
| ├─ latest_user_submission_score | number (float) | Score of the latest submission. |
| ├─ max_question_score | number (float) | Maximum score for the question. |
| ├─ is_answer_seen | boolean | Whether the answer was seen. |
| ├─ show_solution | boolean | Whether the solution can be shown. |
| ├─ show_code_complexity | boolean | Whether code complexity is shown. |
| ├─ feature_flags_str | string | Feature flags (stringified). |
| └─ plagiarism_match_score | number (float) | Plagiarism match score. |

### Error Responses (400)

```json
{
  "res_status": "INVALID_EXAM_ATTEMPT_ID",
  "http_status_code": 400,
  "response": "Exam attempt ID is invalid"
}
```

### Possible res_status values:

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

INVALID_EXAM_ATTEMPT_ID - Invalid exam attempt ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

INVALID_ATTEMPT_USER_ID - Invalid attempt user ID provided in request body.

INVALID_EXAM_CONTENT_TYPE - Exam content type is not valid for coding questions.

## 13. Get HTML Coding Questions Summary

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/org_assess/user/attempt/exam/html_coding_questions_summary/get/`

### Summary

Retrieve a summary of HTML coding questions and the candidate's submission status for an exam attempt.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| org_assess_id | string (uuid) | Yes | Unique ID of the assessment. |
| attempt_user_id | string (uuid) | Yes | Unique ID of the candidate. |
| exam_attempt_id | string (uuid) | Yes | Unique ID of the exam attempt. |

### Example Request

```json
{
  "org_assess_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "attempt_user_id": "4ab85f64-5717-4562-b3fc-2c963f66abc9",
  "exam_attempt_id": "6cc05f64-5717-4562-b3fc-2c963f66ghi2"
}
```

### Success Response (200)

```json
[
  {
    "question_id": "string",
    "question_number": 1,
    "question_status": "COMPLETED",
    "short_text": "string",
    "test_cases_summary": {
      "total_test_cases_count": 10,
      "passed_test_cases_count": 8
    },
    "latest_user_submission_score": 0,
    "best_user_submission_details": {
      "user_submission_score": 0,
      "passed_test_cases_count": 8
    },
    "max_question_score": 10,
    "is_answer_seen": false,
    "difficulty": "EASY",
    "show_solution": false,
    "visual_similarity_percentage": 0
  }
]
```

| Field | Type | Description |
|---|---|---|
| (array item) | HTMLCodingQuestionSummary | Summary of a single HTML coding question. |
| ├─ question_id | string | Unique ID of the question. |
| ├─ question_number | integer | Ordinal number of the question. |
| ├─ question_status | string | Status (NOT_ATTEMPTED, ATTEMPT_STARTED, ATTEMPT_SUBMITTED, COMPLETED). |
| ├─ short_text | string | Short description of the question. |
| ├─ test_cases_summary | object | Test case counts (total_test_cases_count, passed_test_cases_count). |
| ├─ latest_user_submission_score | number (float) | Score of the latest submission. |
| ├─ best_user_submission_details | object | Best submission (user_submission_score, passed_test_cases_count). |
| ├─ max_question_score | number (float) | Maximum score for the question. |
| ├─ is_answer_seen | boolean | Whether the answer was seen. |
| ├─ difficulty | string | Difficulty (EASY, MEDIUM, HARD). |
| ├─ show_solution | boolean | Whether the solution can be shown. |
| └─ visual_similarity_percentage | number (float) | Visual similarity percentage against the expected output. |

### Error Responses (400)

```json
{
  "res_status": "INVALID_EXAM_ATTEMPT_ID",
  "http_status_code": 400,
  "response": "Exam attempt ID is invalid"
}
```

### Possible res_status values:

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

INVALID_EXAM_ATTEMPT_ID - Invalid exam attempt ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

INVALID_ATTEMPT_USER_ID - Invalid attempt user ID provided in request body.

INVALID_EXAM_CONTENT_TYPE - Exam content type is not valid for HTML coding questions.

## 14. Get SQL Coding Questions Submissions

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/org_assess/user/attempt/exam/sql_coding_questions_submissions/get/`

### Summary

Retrieve, in batch, the candidate's SQL coding question submissions for an exam attempt.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| org_assess_id | string (uuid) | Yes | Unique ID of the assessment. |
| attempt_user_id | string (uuid) | Yes | Unique ID of the candidate. |
| exam_attempt_id | string (uuid) | Yes | Unique ID of the exam attempt. |

### URL Query Parameters

| Parameter | Type | Required? | Description |
|---|---|---|---|
| offset | integer | Yes | Starting index for the query result |
| length | integer | Yes | Number of objects to fetch |

### Example Request

`POST`
`/org_assess/user/attempt/exam/sql_coding_questions_submissions/get/?offset=0&length=10`

```json
{
  "org_assess_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "attempt_user_id": "4ab85f64-5717-4562-b3fc-2c963f66abc9",
  "exam_attempt_id": "6cc05f64-5717-4562-b3fc-2c963f66ghi2"
}
```

### Success Response (200)

```json
{
  "content": "string",
  "content_format": "TEXT",
  "db_url": "string",
  "submissions": [
    {
      "question_details": {
        "question_id": "string",
        "question_type": "SQL_CODING",
        "table_names": [
          "string"
        ],
        "question": {
          "content": "string",
          "short_text": "string",
          "difficulty": "EASY",
          "content_type": "TEXT"
        },
        "question_number": 1,
        "default_code": {
          "code_id": "string",
          "code_content": "string",
          "language": "SQL"
        },
        "latest_saved_code": {
          "code_id": "string",
          "code_content": "string",
          "language": "SQL"
        }
      },
      "latest_submission": {
        "submission_id": "string",
        "evaluation_result": "CORRECT",
        "coding_answer": "string",
        "score": 0
      },
      "show_solution": false
    }
  ]
}
```

| Field | Type | Description |
|---|---|---|
| content | string | Shared context/content for the SQL questions. |
| content_format | string | Format of content (TEXT, HTML, LATEX, ATTACHMENT, MARKDOWN). |
| db_url | string | URL to the database used for the SQL questions. |
| submissions | array of SQLCodingQuestionUserSubmission | Per-question submission details. |
| ├─ question_details | object | The SQL question definition (id, type, table names, question content, default/saved code). |
| ├─ latest_submission | object | Latest submission (submission_id, evaluation_result [CORRECT, INCORRECT], coding_answer, score). |
| └─ show_solution | boolean | Whether the solution can be shown. |

### Error Responses (400)

```json
{
  "res_status": "INVALID_OFFSET_LENGTH",
  "http_status_code": 400,
  "response": "Offset or Length parameters are invalid"
}
```

### Possible res_status values:

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

INVALID_EXAM_ATTEMPT_ID - Invalid exam attempt ID provided in request body.

INVALID_OFFSET_LENGTH - Invalid offset or length parameters provided.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

INVALID_ATTEMPT_USER_ID - Invalid attempt user ID provided in request body.

INVALID_EXAM_CONTENT_TYPE - Exam content type is not valid for SQL coding questions.

## 15. Get User Attempt Proctor Image Details

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/org_assess/user/attempt/proctor/image/get/`

### Summary

Retrieve proctor image logs (with signed URLs) for a candidate's assessment attempt.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| org_assess_id | string (uuid) | Yes | Unique ID of the assessment. |
| attempt_user_id | string (uuid) | Yes | Unique ID of the candidate. |

### Example Request

```json
{
  "org_assess_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "attempt_user_id": "4ab85f64-5717-4562-b3fc-2c963f66abc9"
}
```

### Success Response (200)

```json
{
  "proctor_image_logs": [
    {
      "signed_image_url": "string",
      "creation_datetime": "string",
      "is_integrity_violated": false,
      "order": 1
    }
  ]
}
```

| Field | Type | Description |
|---|---|---|
| proctor_image_logs | array of ProctorImageLogDetails | List of proctor image log entries. |
| ├─ signed_image_url | string | Presigned URL to the proctor image. |
| ├─ creation_datetime | string | When the image was captured. |
| ├─ is_integrity_violated | boolean | Whether this image was flagged for an integrity violation. |
| └─ order | integer | Ordering index of the image. |

### Error Responses (400)

```json
{
  "res_status": "WEBCAM_NOT_ENABLED_FOR_EXAM",
  "http_status_code": 400,
  "response": "Webcam not enabled for exam"
}
```

### Possible res_status values:

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

INVALID_ATTEMPT_USER_ID - Invalid attempt user ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

WEBCAM_NOT_ENABLED_FOR_EXAM - Webcam proctoring was not enabled for the exam.

PROCTOR_IMAGES_EXPIRED - The proctor images have expired.

## 16. Get Assess Attempt Difficulty Analysis Details

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/org_assess/user/attempt/difficulty_analysis_details/get/`

### Summary

Retrieve a difficulty-wise score breakdown for a candidate's assessment attempt.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| org_assess_id | string (uuid) | Yes | Unique ID of the assessment. |
| attempt_user_id | string (uuid) | Yes | Unique ID of the candidate. |

### Example Request

```json
{
  "org_assess_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "attempt_user_id": "4ab85f64-5717-4562-b3fc-2c963f66abc9"
}
```

### Success Response (200)

```json
{
  "assess_difficulties": [
    {
      "difficulty_level": "EASY",
      "user_score": 0,
      "total_score": 0,
      "total_questions_count": 0,
      "user_score_accuracy_percentage": 0
    }
  ]
}
```

| Field | Type | Description |
|---|---|---|
| assess_difficulties | array | Difficulty-wise score breakdown. |
| ├─ difficulty_level | string | Difficulty (EASY, MEDIUM, HARD). |
| ├─ user_score | number (float) | Score achieved at this difficulty level. |
| ├─ total_score | number (float) | Maximum score at this difficulty level. |
| ├─ total_questions_count | integer | Number of questions at this difficulty level. |
| └─ user_score_accuracy_percentage | integer | Accuracy percentage at this difficulty level. |

### Error Responses (400)

```json
{
  "res_status": "INVALID_ATTEMPT_USER_ID",
  "http_status_code": 400,
  "response": "Attempt user ID is invalid"
}
```

### Possible res_status values:

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

INVALID_ATTEMPT_USER_ID - Invalid attempt user ID provided in request body.

ORG_ASSESSMENT_NOT_STARTED - Assessment has not started by the time the request is made.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

## 17. Get User Org Assess Activity Logs

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/org_assess/user/activity/logs/get/`

### Summary

Retrieve a paginated list of activity logs for a candidate's assessment attempt.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| org_assess_id | string (uuid) | Yes | Unique ID of the assessment. |
| attempt_user_id | string (uuid) | Yes | Unique ID of the candidate. |

### URL Query Parameters

| Parameter | Type | Required? | Description |
|---|---|---|---|
| limit | integer | Yes | Maximum number of records to return |
| offset | integer | Yes | Starting index for the query result |

### Example Request

`POST`
`/org_assess/user/activity/logs/get/?offset=0&limit=10`

```json
{
  "org_assess_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "attempt_user_id": "4ab85f64-5717-4562-b3fc-2c963f66abc9"
}
```

### Success Response (200)

```json
{
  "activity_logs": [
    {
      "signed_media_url": "string",
      "media_type": "IMAGE",
      "creation_datetime": "string",
      "activity_type_enum": "ASSESSMENT_STARTED",
      "order": 1,
      "metadata_str": "string"
    }
  ],
  "total_activity_logs_count": 1
}
```

| Field | Type | Description |
|---|---|---|
| activity_logs | array | List of activity log entries. |
| ├─ signed_media_url | string | Presigned URL to the associated media (if any). |
| ├─ media_type | string | Media type (IMAGE, AUDIO, VIDEO). |
| ├─ creation_datetime | string | When the activity occurred. |
| ├─ activity_type_enum | string | Activity type (see enum below). |
| ├─ order | integer | Ordering index of the log. |
| └─ metadata_str | string | Additional metadata (stringified). |
| total_activity_logs_count | integer | Total count of activity logs. |

activity_type_enum values: ASSESSMENT_STARTED, ASSESSMENT_RESUMED, ADMIN_TERMINATED_THE_ASSESSMENT, ASSESSMENT_QUIT_BY_USER, SECTION_STARTED, SECTION_RESUMED, SECTION_QUIT_BY_USER, SECTION_TERMINATED, SECTION_TIMEOUT, SECTION_COMPLETED, ALL_SECTIONS_COMPLETED, ASSESSMENT_TIMEOUT, PERIODIC_PIN_VALIDATION_NO_SHOWUP, PERIODIC_PIN_VALIDATION_SUCCESS, PERIODIC_PIN_VALIDATION_WRONG_PIN.

### Error Responses (400)

```json
{
  "res_status": "INVALID_ORG_ASSESS_ID",
  "http_status_code": 400,
  "response": "Org assess ID is invalid"
}
```

### Possible res_status values:

UNAUTHORIZED_USER_ROLE - The user role is not authorized for this action.

INVALID_ORG_ASSESS_ID - Invalid org assess ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

INVALID_ATTEMPT_USER_ID - Invalid attempt user ID provided in request body.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

ACTIVITY_FILES_EXPIRED - The activity media files have expired.

INVALID_OFFSET_LIMIT - Invalid offset or limit parameters provided.

## 18. Get Coding Questions Submissions

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/user/exam_attempt/coding/questions/submissions/v1/`

### Summary

Retrieve the candidate's latest submissions (with evaluation results) for a set of coding questions in an exam attempt.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| org_assess_id | string (uuid) | Yes | Unique ID of the assessment. |
| attempt_user_id | string (uuid) | Yes | Unique ID of the candidate. |
| exam_attempt_id | string (uuid) | Yes | Unique ID of the exam attempt. |
| questions | array of objects | Yes | Questions to fetch submissions for. |
| ├─ question_id | string | Yes | Unique ID of the question. |
| └─ question_number | integer | Yes | Ordinal number of the question. |

### Example Request

```json
{
  "org_assess_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "attempt_user_id": "4ab85f64-5717-4562-b3fc-2c963f66abc9",
  "exam_attempt_id": "6cc05f64-5717-4562-b3fc-2c963f66ghi2",
  "questions": [
    {
      "question_id": "string",
      "question_number": 1
    }
  ]
}
```

### Success Response (200)

```json
{
  "submissions": [
    {
      "question_details": {
        "question_type": "CODING",
        "question_id": "string",
        "question_number": 1,
        "question": {
          "content": "string",
          "content_type": "TEXT",
          "short_text": "string",
          "difficulty": "EASY"
        },
        "code": {
          "code_id": "string",
          "code_content": "string",
          "language": "PYTHON"
        },
        "latest_saved_code": {
          "code_id": "string",
          "code_content": "string",
          "language": "PYTHON"
        },
        "test_cases": [
          {
            "test_case_id": "string",
            "input": "string",
            "output": "string",
            "has_multiple_outputs": false,
            "possible_outputs": [
              "string"
            ]
          }
        ]
      },
      "latest_submission": {
        "submission_id": "string",
        "time_spent": 0,
        "submission_time": "2026-01-01T00:00:00Z",
        "score": 0,
        "evaluation_result": "CORRECT",
        "coding_answer": "string",
        "errors": "string",
        "code_complexity_metadata_str": "string",
        "language": "PYTHON",
        "test_case_results": [
          {
            "test_case_id": "string",
            "errors": "string",
            "evaluation_result": "CORRECT"
          }
        ]
      }
    }
  ]
}
```

| Field | Type | Description |
|---|---|---|
| submissions | array of CodingQuestionLatestUserSubmission | Latest submission details per requested question. |
| ├─ question_details | object | The coding question definition (type, id, number, content, default/saved code, test cases). |
| └─ latest_submission | object | Latest submission incl. evaluation_result, per test-case results, code, errors and complexity metadata. |

evaluation_result values: CORRECT, INCORRECT, PARTIALLY_CORRECT, COMPILE_ERROR, RUN_TIME_ERROR, TIME_LIMIT_EXCEEDED, MEMORY_LIMIT_EXCEEDED, COMPILATION_ERROR, ERROR.

### Error Responses (400)

```json
{
  "res_status": "QUESTIONS_DOES_NOT_BELONG_TO_EXAM_ATTEMPT",
  "http_status_code": 400,
  "response": "Questions do not belong to the exam attempt"
}
```

### Possible res_status values:

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

INVALID_ATTEMPT_USER_ID - Invalid attempt user ID provided in request body.

INVALID_EXAM_ATTEMPT_ID - Invalid exam attempt ID provided in request body.

QUESTIONS_DOES_NOT_BELONG_TO_EXAM_ATTEMPT - One or more questions do not belong to the exam attempt.

EXAM_ATTEMPT_ALREADY_ENDED - The exam attempt has already ended.

INVALID_EXAM_CONTENT_TYPE - Exam content type is not valid for coding questions.

## 19. Get HTML Coding Questions Submissions

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/user/exam_attempt/html_coding/questions/submissions/v1/`

### Summary

Retrieve the candidate's latest submissions (with evaluation results) for a set of HTML coding questions in an exam attempt.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| org_assess_id | string (uuid) | Yes | Unique ID of the assessment. |
| attempt_user_id | string (uuid) | Yes | Unique ID of the candidate. |
| exam_attempt_id | string (uuid) | Yes | Unique ID of the exam attempt. |
| questions | array of objects | Yes | Questions to fetch submissions for. |
| ├─ question_id | string | Yes | Unique ID of the question. |
| └─ question_number | integer | Yes | Ordinal number of the question. |

### Example Request

```json
{
  "org_assess_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "attempt_user_id": "4ab85f64-5717-4562-b3fc-2c963f66abc9",
  "exam_attempt_id": "6cc05f64-5717-4562-b3fc-2c963f66ghi2",
  "questions": [
    {
      "question_id": "string",
      "question_number": 1
    }
  ]
}
```

### Success Response (200)

```json
{
  "submissions": [
    {
      "question_details": {
        "question_type": "HTML_CODING",
        "question_id": "string",
        "question_number": 1,
        "question": {
          "content": "string",
          "content_type": "TEXT",
          "difficulty": "EASY",
          "short_text": "string"
        },
        "read_only_languages": [
          "HTML"
        ],
        "default_snippet": {
          "repository_id": "string",
          "code_details": [
            {
              "code_content": "string",
              "language": "HTML"
            }
          ]
        },
        "last_saved_snippet": {
          "repository_id": "string",
          "code_details": [
            {
              "code_content": "string",
              "language": "HTML"
            }
          ]
        },
        "test_cases": [
          {
            "test_case_id": "string",
            "display_text": "string",
            "criteria": "string",
            "evaluation_type": "PUPPETEER_BASED",
            "order": 1,
            "reason_for_failure": "string"
          }
        ],
        "visual_regression_metadata_str": "string"
      },
      "latest_submission": {
        "submission_id": "string",
        "time_spent": 0,
        "submission_datetime": "string",
        "score": 0,
        "submitted_response": {
          "repository_id": "string",
          "code_details": [
            {
              "code_content": "string",
              "language": "HTML"
            }
          ]
        },
        "evaluation_result": "CORRECT",
        "test_case_details": [
          {
            "test_case_id": "string",
            "display_text": "string",
            "criteria": "string",
            "evaluation_type": "PUPPETEER_BASED",
            "order": 1,
            "reason_for_failure": "string",
            "evaluation_result": "CORRECT"
          }
        ]
      }
    }
  ]
}
```

| Field | Type | Description |
|---|---|---|
| submissions | array of HTMLCodingQuestionsWithLatestSubmission | Latest submission details per requested question. |
| ├─ question_details | object | The HTML coding question definition (type, id, number, content, read-only languages, default/last-saved snippet, test cases). |
| └─ latest_submission | object | Latest submission incl. evaluation_result, submitted snippet, and per test-case evaluation results. |

evaluation_result values: CORRECT, INCORRECT, PARTIALLY_CORRECT. Test-case evaluation_type values: CLIENT_SIDE_EVALUATION, JS_PARSER, JSX_PARSER, PUPPETEER_BASED, CSS_PARSER.

### Error Responses (400)

```json
{
  "res_status": "QUESTIONS_DOES_NOT_BELONG_TO_EXAM_ATTEMPT",
  "http_status_code": 400,
  "response": "Questions do not belong to the exam attempt"
}
```

### Possible res_status values:

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

INVALID_ATTEMPT_USER_ID - Invalid attempt user ID provided in request body.

INVALID_EXAM_ATTEMPT_ID - Invalid exam attempt ID provided in request body.

QUESTIONS_DOES_NOT_BELONG_TO_EXAM_ATTEMPT - One or more questions do not belong to the exam attempt.

EXAM_ATTEMPT_ALREADY_ENDED - The exam attempt has already ended.

INVALID_EXAM_CONTENT_TYPE - Exam content type is not valid for HTML coding questions.

## 20. Get IDE Coding Questions Summary

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/org_assess/user/attempt/exam/ide_coding_questions_summary/get/`

### Summary

Retrieve a summary of IDE coding questions and the candidate's submission status for an exam attempt, along with the associated IDE session details when available.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| org_assess_id | string (uuid) | Yes | Unique ID of the assessment. |
| attempt_user_id | string (uuid) | Yes | Unique ID of the candidate. |
| exam_attempt_id | string (uuid) | Yes | Unique ID of the exam attempt. |

### Example Request

```json
{
  "org_assess_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "attempt_user_id": "4ab85f64-5717-4562-b3fc-2c963f66abc9",
  "exam_attempt_id": "6cc05f64-5717-4562-b3fc-2c963f66ghi2"
}
```

### Success Response (200)

```json
{
  "questions": [
    {
      "question_id": "string",
      "question_number": 1,
      "question_status": "COMPLETED",
      "short_text": "string",
      "test_cases_summary": {
        "total_test_cases_count": 10,
        "passed_test_cases_count": 8
      },
      "latest_user_submission_score": 0,
      "best_user_submission_details": {
        "user_submission_score": 0,
        "passed_test_cases_count": 8
      },
      "max_question_score": 10,
      "is_answer_seen": false,
      "difficulty": "EASY"
    }
  ],
  "session_details": {
    "session_id": "string",
    "session_display_id": "string"
  }
}
```

| Field | Type | Description |
|---|---|---|
| questions | array of CodingQuestionsBaseSummary | Summary of each IDE coding question in the exam attempt. |
| ├─ question_id | string | Unique ID of the question. |
| ├─ question_number | integer | Ordinal number of the question. |
| ├─ question_status | string | Status (NOT_ATTEMPTED, ATTEMPT_STARTED, ATTEMPT_SUBMITTED, COMPLETED). |
| ├─ short_text | string | Short description of the question. |
| ├─ test_cases_summary | object | Test case counts (total_test_cases_count, passed_test_cases_count). |
| ├─ latest_user_submission_score | number (float) | Score of the latest submission. |
| ├─ best_user_submission_details | object | Best submission (user_submission_score, passed_test_cases_count). |
| ├─ max_question_score | number (float) | Maximum score for the question. |
| ├─ is_answer_seen | boolean | Whether the answer was seen. |
| └─ difficulty | string | Difficulty (EASY, MEDIUM, HARD). |
| session_details | object | IDE session associated with the exam attempt (when present). |
| ├─ session_id | string | Unique ID of the IDE session. |
| └─ session_display_id | string | Human-readable display ID of the IDE session. |

### Error Responses (400)

```json
{
  "res_status": "INVALID_EXAM_ATTEMPT_ID",
  "http_status_code": 400,
  "response": "Exam attempt ID is invalid"
}
```

### Possible res_status values:

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

INVALID_EXAM_ATTEMPT_ID - Invalid exam attempt ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

INVALID_ATTEMPT_USER_ID - Invalid attempt user ID provided in request body.

INVALID_EXAM_CONTENT_TYPE - Exam content type is not valid for IDE coding questions.

## 21. Get Primitive Coding Questions Submissions

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/org_assess/user/attempt/exam/primitive_coding_questions_submissions/get/`

### Summary

Retrieve, in batch, the candidate's submissions for primitive coding questions (MCQ, FIB, textual, rearrange, audio, FIB coding variants, etc.) for an exam attempt, filtered by evaluation result.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| org_assess_id | string (uuid) | Yes | Unique ID of the assessment. |
| attempt_user_id | string (uuid) | Yes | Unique ID of the candidate. |
| exam_attempt_id | string (uuid) | Yes | Unique ID of the exam attempt. |
| evaluation_result | string | Yes | Filter submissions by result (CORRECT, INCORRECT, PARTIALLY_CORRECT). |

### URL Query Parameters

| Parameter | Type | Required? | Description |
|---|---|---|---|
| offset | integer | Yes | Starting index for the query result |
| length | integer | Yes | Number of objects to fetch |

### Example Request

`POST`
`/org_assess/user/attempt/exam/primitive_coding_questions_submissions/get/?offset=0&length=10`

```json
{
  "org_assess_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "attempt_user_id": "4ab85f64-5717-4562-b3fc-2c963f66abc9",
  "exam_attempt_id": "6cc05f64-5717-4562-b3fc-2c963f66ghi2",
  "evaluation_result": "CORRECT"
}
```

### Success Response (200)

```json
{
  "submissions": [
    {
      "question_details": {
        "question_type": "MULTIPLE_CHOICE",
        "question_id": "string",
        "question_number": 1,
        "question": {
          "content": "string",
          "short_text": "string",
          "content_type": "TEXT",
          "difficulty": "EASY"
        },
        "options": [
          {
            "option_id": "string",
            "order": 1,
            "content": "string",
            "short_text": "string",
            "content_type": "TEXT",
            "metadata": "string"
          }
        ],
        "code_analysis": {
          "code_analysis_id": "string",
          "title": "string",
          "is_debug_mode_enabled": false,
          "is_run_code_enabled": false,
          "code_details": {
            "code_id": "string",
            "code": "string",
            "language": "PYTHON"
          },
          "available_code_languages": [
            "PYTHON"
          ]
        },
        "test_cases": [
          {
            "test_case_id": "string",
            "input": "string",
            "output": "string",
            "has_multiple_outputs": false,
            "possible_outputs": [
              "string"
            ]
          }
        ],
        "html_coding_test_cases": [
          {
            "test_case_id": "string",
            "display_text": "string",
            "criteria": "string",
            "order": 1,
            "reason_for_failure": "string",
            "evaluation_type": "PUPPETEER_BASED"
          }
        ],
        "ai_evaluation_response_fields": "string",
        "question_configuration": {
          "time_limit": 0,
          "scoring_configuration": {
            "correct_answer_score": 1,
            "wrong_answer_score": 0
          },
          "skip_configuration": {
            "skip_enabled": false
          }
        }
      },
      "latest_submission": {
        "submission_id": "string",
        "time_spent": 0,
        "submission_time": "2026-01-01T00:00:00Z",
        "score": 0,
        "evaluation_result": "CORRECT",
        "multiple_choice_answer_id": "string",
        "more_than_one_multiple_choice_answer_ids": [
          "string"
        ],
        "fill_in_the_blank_answer": [
          {
            "answer": "string",
            "blank_no": 1
          }
        ],
        "textual_answer": "string",
        "audio_answer_url": "string",
        "audio_answer": "string",
        "fib_coding": [
          {
            "block_id": "string",
            "code": "string",
            "block_type": "DEFAULT",
            "start_line_number": 1,
            "order": 1
          }
        ],
        "fib_html_coding": [
          {
            "code_blocks": [
              {
                "block_id": "string",
                "code": "string",
                "block_type": "DEFAULT",
                "start_line_number": 1,
                "order": 1
              }
            ],
            "language": "HTML"
          }
        ],
        "fib_sql_coding": [
          {
            "block_id": "string",
            "code": "string",
            "block_type": "DEFAULT",
            "start_line_number": 1,
            "order": 1
          }
        ],
        "rearrange_option_ids": [
          "string"
        ],
        "ai_evaluation_data_str": "string"
      },
      "answer": {
        "multiple_choice_answer_id": "string",
        "more_than_one_multiple_choice_answer_ids": [
          "string"
        ],
        "fill_in_the_blank_answer": [
          {
            "answer": "string",
            "blank_no": 1
          }
        ],
        "textual_answer": "string",
        "audio_answer_url": "string",
        "audio_answer": "string",
        "fib_coding": [
          {
            "block_id": "string",
            "code": "string",
            "block_type": "DEFAULT",
            "start_line_number": 1,
            "order": 1
          }
        ],
        "fib_html_coding": [
          {
            "code_blocks": [
              {
                "block_id": "string",
                "code": "string",
                "block_type": "DEFAULT",
                "start_line_number": 1,
                "order": 1
              }
            ],
            "language": "HTML"
          }
        ],
        "fib_sql_coding": [
          {
            "block_id": "string",
            "code": "string",
            "block_type": "DEFAULT",
            "start_line_number": 1,
            "order": 1
          }
        ],
        "rearrange_option_ids": [
          "string"
        ],
        "explanation_for_answer": {
          "content": "string",
          "content_type": "TEXT"
        }
      }
    }
  ],
  "total_submissions_count": 1
}
```

| Field | Type | Description |
|---|---|---|
| submissions | array of PrimitiveCodingQuestionUserSubmission | Per-question submission details matching the filter. |
| ├─ question_details | object | Primitive coding question definition (type, content, options, code analysis / FIB details, test cases, configuration). |
| ├─ latest_submission | object | Latest submission incl. evaluation_result, score, time spent, and the answer payload for the question type. |
| └─ answer | object | Correct/expected answer for the question, plus optional explanation_for_answer. |
| total_submissions_count | integer | Total number of submissions matching the filter (before pagination). |

question_type values: CODE_ANALYSIS_MULTIPLE_CHOICE, CODE_ANALYSIS_MORE_THAN_ONE_MULTIPLE_CHOICE, CODE_ANALYSIS_FILL_IN_THE_BLANKS, CODE_ANALYSIS_TEXTUAL, MULTIPLE_CHOICE, MORE_THAN_ONE_MULTIPLE_CHOICE, FILL_IN_THE_BLANKS, FIB_CODING, FIB_HTML_CODING, TEXTUAL, REARRANGE, AUDIO, FIB_SQL_CODING.

evaluation_result values: CORRECT, INCORRECT, PARTIALLY_CORRECT, COMPILE_ERROR, RUN_TIME_ERROR, TIME_LIMIT_EXCEEDED.

explanation_for_answer.content_type values: TEXT, HTML, LATEX, MARKDOWN.

### Error Responses (400)

```json
{
  "res_status": "INVALID_EVALUATION_RESULT",
  "http_status_code": 400,
  "response": "Evaluation result is invalid"
}
```

### Possible res_status values:

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

INVALID_EXAM_ATTEMPT_ID - Invalid exam attempt ID provided in request body.

INVALID_EVALUATION_RESULT - Invalid evaluation_result value provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

INVALID_ATTEMPT_USER_ID - Invalid attempt user ID provided in request body.

INVALID_EXAM_CONTENT_TYPE - Exam content type is not valid for primitive coding questions.

## 22. Get IDE Coding Question Submissions

### Endpoint

`POST`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/user/exam_attempt/ide_coding_question/submissions/`

### Summary

Retrieve the candidate's submissions for a specific IDE coding question in an exam attempt, including status, test-case counts, and submission URL/datetime for each submission.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

Content-Type: application/json

| Field | Type | Required? | Description |
|---|---|---|---|
| org_assess_id | string (uuid) | Yes | Unique ID of the assessment. |
| attempt_user_id | string (uuid) | Yes | Unique ID of the candidate. |
| exam_attempt_id | string (uuid) | Yes | Unique ID of the exam attempt. |
| question_id | string | Yes | Unique ID of the IDE coding question. |
| question_number | integer | Yes | Ordinal number of the question. |

### Example Request

```json
{
  "org_assess_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "attempt_user_id": "4ab85f64-5717-4562-b3fc-2c963f66abc9",
  "exam_attempt_id": "6cc05f64-5717-4562-b3fc-2c963f66ghi2",
  "question_id": "string",
  "question_number": 1
}
```

### Success Response (200)

```json
{
  "submissions": [
    {
      "submission_id": "string",
      "submission_status": "CORRECT",
      "passed_test_cases_count": 8,
      "total_test_cases_count": 10,
      "submission_url": "string",
      "submission_datetime": "string"
    }
  ]
}
```

| Field | Type | Description |
|---|---|---|
| submissions | array of IDECodingQuestionSubmissionDetails | Submissions for the requested IDE coding question. |
| ├─ submission_id | string | Unique ID of the submission. |
| ├─ submission_status | string | Status (CORRECT, INCORRECT, PARTIALLY_CORRECT, COMPILE_ERROR, RUN_TIME_ERROR, TIME_LIMIT_EXCEEDED). |
| ├─ passed_test_cases_count | number | Number of test cases passed in this submission. |
| ├─ total_test_cases_count | number | Total number of test cases for the question. |
| ├─ submission_url | string | URL to view the submission in the IDE. |
| └─ submission_datetime | string | Datetime when the submission was made. |

### Error Responses (400)

```json
{
  "res_status": "QUESTIONS_DOES_NOT_BELONG_TO_EXAM_ATTEMPT",
  "http_status_code": 400,
  "response": "Questions do not belong to the exam attempt"
}
```

### Possible res_status values:

INVALID_ASSESSMENT_ID - Invalid assessment ID provided in request body.

ORG_ASSESSMENT_NOT_PUBLISHED - Assessment is not published by the time the request is made.

ORG_ASSESS_DOES_NOT_BELONGS_TO_USER - User does not belong to the assessment creator organization.

INVALID_ATTEMPT_USER_ID - Invalid attempt user ID provided in request body.

INVALID_EXAM_ATTEMPT_ID - Invalid exam attempt ID provided in request body.

QUESTIONS_DOES_NOT_BELONG_TO_EXAM_ATTEMPT - The question does not belong to the exam attempt.

INVALID_EXAM_CONTENT_TYPE - Exam content type is not valid for IDE coding questions.

## 23. Authenticate API Key

### Endpoint

`GET`
`https://nxtwave-assessments-backend-topin-prod-apis.ccbp.in/api/nw_integrations/authenticate/v1/`

### Summary

Validate an API key. Returns a success response when the provided X-API-KEY is valid.

### Headers

| Header | Type | Required? | Description |
|---|---|---|---|
| X-API-KEY | string | Yes | API key for authentication |

### Request Body

None. This endpoint takes no request body or query parameters.

### Example Request

`GET`
`/authenticate/v1/`

### Success Response (200)

```json
{}
Field	Type	Description
(empty)	-	An empty 200 response indicates the API key is valid.
Error Responses
An invalid or missing API key is rejected by the authentication layer (e.g. 401/403) before reaching the endpoint.

Common 400 Bad Request Schema
In all 400 responses, the structure follows this pattern:

{
  "res_status": "<ERROR_ENUM_VALUE>",
  "http_status_code": 400,
  "response": "Error description"
}
```

Where:

res_status can be one of the enumerated error codes described under each endpoint.

http_status_code is always 400 for Bad Request.

response is a human-readable explanation of the error.

## Notes

Include your X-API-KEY header with a valid API key for each request.

Date/time fields (e.g., start_datetime, end_datetime) are strings. The exact date/time format is %Y-%m-%d %H:%M:%S.

UUID fields must be valid UUID strings.

Numeric fields (e.g., score, average_score) can be integer or float as indicated.

Some fields, such as content_tags, custom_properties, and sections, are optional arrays. If not relevant, they may be empty or omitted, depending on your system design.

BATCH_SIZE_EXCEEDED errors imply too many items were sent in one request (e.g., too many candidate IDs). The max batch size / page limit is 20 items per request.

API request body should be a stringified JSON in the format mentioned for each API.

The /invite/assess/candidates/v2/ endpoint invites existing candidates by candidate_user_ids, whereas /invite/assess/candidates/v1/ creates/invites candidates from candidates_details (name/email/phone).
