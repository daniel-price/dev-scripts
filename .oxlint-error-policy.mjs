// Catch bindings make it possible to inspect or propagate the original error.
export default {
  meta: { name: "error-policy" },
  rules: {
    "require-catch-binding": {
      create(context) {
        return {
          CatchClause(node) {
            if (node.param === null) {
              context.report({
                node,
                message:
                  "Capture the error and handle or propagate it; explicitly justify intentional exceptions.",
              });
            }
          },
        };
      },
    },
  },
};
