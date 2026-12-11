import { pick, snakeCase } from 'lodash-es'
import { createHash, randomUUID } from 'crypto'
import { ErrorObject } from 'ajv'

// AJV reports every error, so each extra property in a body adds one.
// Cap the count so one large body cannot produce thousands of error records.
export const MAX_VALIDATION_ERRORS = 10

// https://ajv.js.org/api.html#error-objects
const errorKeys = [
  'keyword',
  'instancePath',
  'schemaPath',
  'params',
  'propertyName',
  'message',
  'schema',
  'parentSchema',
  'data',
]

// Include a 10-second bucket so repeated failures dedupe per window.
// Hash the joined errors so keys stay a fixed length, since property names come from the request body.
export function getValidationErrorHash(errors: ErrorObject[]) {
  const window: number = Math.floor(new Date().getTime() / 10000)
  const joined = errors
    .slice(0, MAX_VALIDATION_ERRORS)
    .map((error: ErrorObject) => error.message + error.instancePath + JSON.stringify(error.params))
    .join(':')
  return `${window}:${createHash('sha256').update(joined).digest('hex')}`
}

export function formatErrors(errors: ErrorObject[], body: unknown) {
  const raw = makeString(body)
  return errors.slice(0, MAX_VALIDATION_ERRORS).map((error) => ({
    event_id: randomUUID(),
    version: '1.0.0',
    created: new Date().toISOString(),
    raw,

    // snake_case avoids quoted mixed-case column names in SQL.
    ...Object.fromEntries(
      Object.entries(pick(error, errorKeys)).map(([key, value]) => [
        snakeCase(key),
        makeString(value),
      ]),
    ),
  }))
}

function makeString(value: unknown) {
  return typeof value === 'string' ? value : JSON.stringify(value)
}
