# Spring Boot 백엔드 (Java 17)
FROM eclipse-temurin:17-jdk-jammy AS build
WORKDIR /workspace

# 의존성 먼저 받아 두면 코드만 바뀔 때 빌드가 빠르다
COPY gradlew settings.gradle build.gradle ./
COPY gradle gradle
RUN chmod +x gradlew && ./gradlew --no-daemon dependencies > /dev/null

COPY src src
RUN ./gradlew --no-daemon bootJar -x test \
 && rm -f build/libs/*-plain.jar \
 && cp build/libs/*.jar /workspace/app.jar

FROM eclipse-temurin:17-jre-jammy
WORKDIR /app
ENV TZ=Asia/Seoul \
    JAVA_OPTS="-Dfile.encoding=UTF-8 -XX:MaxRAMPercentage=70"
COPY --from=build /workspace/app.jar /app/app.jar
EXPOSE 8081
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
