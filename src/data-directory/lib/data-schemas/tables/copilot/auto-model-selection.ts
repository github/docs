const autoModelSelectionSchema = {
  type: 'array',
  items: {
    type: 'object',
    additionalProperties: false,
    required: ['name', 'provider'],
    properties: {
      name: {
        type: 'string',
        lintable: true,
      },
      provider: {
        type: 'string',
      },
    },
  },
}

export default autoModelSelectionSchema
