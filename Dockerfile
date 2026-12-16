FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx ng build

FROM nginx:1.27-alpine
ENV FLIGHT_SERVICE_URL=http://flight-service:3013 \
    TICKET_SERVICE_URL=http://ticket-service:3011 \
    PAYMENT_SERVICE_URL=http://payment-service:3012
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/airline_app/browser /usr/share/nginx/html
EXPOSE 3000
HEALTHCHECK --interval=10s --retries=5 CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1
