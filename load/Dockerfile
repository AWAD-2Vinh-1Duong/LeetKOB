FROM grafana/k6:1.4.2
WORKDIR /load
COPY submit-burst.js ./
COPY fixtures ./fixtures
ENTRYPOINT ["k6", "run", "/load/submit-burst.js"]
