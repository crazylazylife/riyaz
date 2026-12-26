# Built from the repository root: docker build -f teaching/Dockerfile .
FROM node:22-bookworm AS build
WORKDIR /app
COPY package.json package-lock.json setup.sh ./
COPY teaching/package.json teaching/package-lock.json teaching/
RUN sh setup.sh
COPY prototype prototype
COPY app app
COPY contracts contracts
COPY teaching teaching
# The page uses one build of the speech detector's runtime. The other builds are large and never asked for.
RUN cd teaching/node_modules/onnxruntime-web/dist && rm -f *.jsep.* *.asyncify.* *.jspi.* *.map

FROM node:22-bookworm-slim
ENV NODE_ENV=production RIYAZ_PUBLIC=1
WORKDIR /app
COPY --from=build /app/prototype prototype
COPY --from=build /app/app app
COPY --from=build /app/contracts contracts
COPY --from=build /app/teaching teaching
CMD ["node", "teaching/server.mjs"]
