> [!NOTE]
> * For `workflow_dispatch`, the workflow also receives the inputs in the `github.event.inputs` context, where all input values are strings. In the `inputs` context, `boolean` inputs are Booleans, and all other declared types, including `number`, are strings. The `choice` type resolves to a string and is a single selectable option.
> * The maximum number of top-level properties for `inputs` is {% ifversion fpt or ghec %}25 {% else %}10 {% endif %}. 
> * The maximum payload for `inputs` is 65,535 characters.
