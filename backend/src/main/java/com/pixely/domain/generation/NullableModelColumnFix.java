package com.pixely.domain.generation;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.*;
import java.util.Locale;

/**
 * generations.model_image_id 를 NULL 허용으로 바꾼다 (모델 없는 썸네일 · 텍스처 컷 때문).
 * 테이블은 ddl-auto=update 로 관리하는데, update 는 컬럼을 추가만 하고 기존 NOT NULL 은 풀지 않는다.
 * 그래서 예전에 만들어진 DB 에서만 한 번 실행되고, 이미 NULL 허용이면 아무것도 하지 않는다.
 */
@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@RequiredArgsConstructor
public class NullableModelColumnFix implements ApplicationRunner {

    private static final String TABLE = "generations";
    private static final String COLUMN = "model_image_id";

    private final DataSource dataSource;

    @Override
    public void run(ApplicationArguments args) throws SQLException {
        if (apply(dataSource)) log.info("{}.{} 를 NULL 허용으로 변경했습니다.", TABLE, COLUMN);
    }

    /** 바꿨으면 true */
    static boolean apply(DataSource dataSource) throws SQLException {
        try (Connection c = dataSource.getConnection()) {
            if (!isNotNull(c)) return false;
            String db = c.getMetaData().getDatabaseProductName().toLowerCase(Locale.ROOT);
            String sql = db.contains("mysql") || db.contains("mariadb")
                    ? "ALTER TABLE " + TABLE + " MODIFY " + COLUMN + " BIGINT NULL"
                    : "ALTER TABLE " + TABLE + " ALTER COLUMN " + COLUMN + " SET NULL";
            try (Statement st = c.createStatement()) {
                st.execute(sql);
            }
            return true;
        }
    }

    private static boolean isNotNull(Connection c) throws SQLException {
        DatabaseMetaData md = c.getMetaData();
        for (String table : new String[]{TABLE, TABLE.toUpperCase(Locale.ROOT)}) {
            try (ResultSet rs = md.getColumns(c.getCatalog(), null, table, null)) {
                while (rs.next()) {
                    if (COLUMN.equalsIgnoreCase(rs.getString("COLUMN_NAME"))) {
                        return rs.getInt("NULLABLE") == DatabaseMetaData.columnNoNulls;
                    }
                }
            }
        }
        return false;
    }
}
