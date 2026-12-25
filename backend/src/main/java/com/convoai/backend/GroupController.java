package com.convoai.backend;

import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.concurrent.ConcurrentHashMap;
@RestController
@RequestMapping("/api/groups")
class GroupController {
    record NewGroup(String name, List<String> members) {}
    record Group(Long id, String name, List<String> members) {}
    record Copies(Map<String, String> copies) {}
    record Item(Long id, String from, String text, String at) {}

    private final JdbcClient db;
    private final UserSessionRepository sessions;

    GroupController(JdbcClient db, UserSessionRepository sessions) {
        this.db = db;
        this.sessions = sessions;
    }

    @GetMapping
    List<Group> list(@RequestHeader("Authorization") String header) {
        return db.sql("select g.id, g.name from chat_groups g join group_members m on m.group_id = g.id where m.user_id = ? order by g.id")
            .param(userId(header))
            .query((rs, n) -> new Group(rs.getLong("id"), rs.getString("name"), members(rs.getLong("id"))))
            .list();
    }

    @PostMapping
    @Transactional
    void create(@RequestBody NewGroup body, @RequestHeader("Authorization") String header) {
        Long me = userId(header);
        if (body.name() == null || body.name().isBlank() || body.name().length() > 40 || body.members() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        Set<Long> ids = new LinkedHashSet<>();
        ids.add(me);
        for (String name : body.members()) {
            ids.add(db.sql("select id from users where username = ?").param(name)
                .query(Long.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND)));
        }
        if (ids.size() < 2 || ids.size() > 10) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        Long group = db.sql("insert into chat_groups(name, admin_id) values (?, ?) returning id")
            .params(body.name().trim(), me).query(Long.class).single();
        for (Long id : ids) {
            db.sql("insert into group_members values (?, ?)").params(group, id).update();
        }
    }

    @GetMapping("/{group}/messages")
    List<Item> history(@PathVariable("group") Long group, @RequestHeader("Authorization") String header) {
        Long me = userId(header);
        requireMember(group, me);
        return db.sql("select * from (select gm.id, u.username, gm.body, gm.created_at from group_messages gm join users u on u.id = gm.sender_id where gm.group_id = ? and gm.recipient_id = ? order by gm.id desc limit 50) t order by id")
            .params(group, me)
            .query((rs, n) -> new Item(rs.getLong("id"), rs.getString("username"), rs.getString("body"),
                rs.getTimestamp("created_at").toInstant().toString()))
            .list();
    }

    @PostMapping("/{group}/messages")
    @Transactional
    void send(@PathVariable("group") Long group, @RequestBody Copies body,
              @RequestHeader("Authorization") String header) {
        Long me = userId(header);
        requireMember(group, me);
        List<String> names = members(group);
        if (body.copies() == null || !body.copies().keySet().equals(new HashSet<>(names))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        for (String name : names) {
            String text = body.copies().get(name);
            if (text == null || !text.startsWith("e2ee:") || text.length() > 12000) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
            }
            db.sql("insert into group_messages(group_id, sender_id, recipient_id, body) select ?, ?, id, ? from users where username = ?")
                .params(group, me, text, name).update();
        }
    }
    @DeleteMapping("/{group}/messages/{id}")
    void delete(@PathVariable("group") Long group, @PathVariable("id") Long id,
                @RequestHeader("Authorization") String header) {
        Long me = userId(header);
        requireMember(group, me);
        // All members' copies of one message have the same time
        int removed = db.sql("delete from group_messages where group_id = ? and sender_id = ? and created_at = (select created_at from group_messages where id = ? and sender_id = ?)")
            .params(group, me, id, me).update();
        if (removed == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
        record State(List<String> typing, List<Long> readByAll) {}
    private final Map<String, Instant> typingTimes = new ConcurrentHashMap<>();

    @PostMapping("/{group}/typing")
    void typing(@PathVariable("group") Long group, @RequestHeader("Authorization") String header) {
        Long me = userId(header);
        requireMember(group, me);
        String name = db.sql("select username from users where id = ?").param(me).query(String.class).single();
        typingTimes.put(group + ":" + name, Instant.now());
    }

    @GetMapping("/{group}/state")
    State state(@PathVariable("group") Long group,
                @RequestParam(name = "seen", defaultValue = "false") boolean seen,
                @RequestHeader("Authorization") String header) {
        Long me = userId(header);
        requireMember(group, me);
        if (seen) {
            db.sql("update group_messages set read_at = now() where group_id = ? and recipient_id = ? and read_at is null")
                .params(group, me).update();
        }
        String mine = db.sql("select username from users where id = ?").param(me).query(String.class).single();
        Instant recent = Instant.now().minusSeconds(4);
        List<String> typing = members(group).stream()
            .filter(n -> !n.equals(mine) && typingTimes.getOrDefault(group + ":" + n, Instant.EPOCH).isAfter(recent))
            .toList();
        List<Long> read = db.sql("select m.id from group_messages m where m.group_id = ? and m.sender_id = ? and m.recipient_id = ? and not exists (select 1 from group_messages c where c.group_id = m.group_id and c.sender_id = m.sender_id and c.created_at = m.created_at and c.recipient_id <> m.sender_id and c.read_at is null) order by m.id desc limit 50")
            .params(group, me, me).query(Long.class).list();
        return new State(typing, read);
    }
        record Info(List<String> members, String admin) {}
    record NewMember(String username) {}

    @GetMapping("/{group}/info")
    Info info(@PathVariable("group") Long group, @RequestHeader("Authorization") String header) {
        requireMember(group, userId(header));
        String admin = db.sql("select u.username from chat_groups g join users u on u.id = g.admin_id where g.id = ?")
            .param(group).query(String.class).single();
        return new Info(members(group), admin);
    }

    @PostMapping("/{group}/members")
    @Transactional
    void add(@PathVariable("group") Long group, @RequestBody NewMember body,
             @RequestHeader("Authorization") String header) {
        Long me = userId(header);
        requireMember(group, me);
        if (!me.equals(admin(group))) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (members(group).size() >= 10) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        db.sql("insert into group_members select ?, id from users where username = ? on conflict do nothing")
            .params(group, body.username()).update();
    }

    @DeleteMapping("/{group}/members/{username}")
    @Transactional
    void removeMember(@PathVariable("group") Long group, @PathVariable("username") String username,
                      @RequestHeader("Authorization") String header) {
        Long me = userId(header);
        requireMember(group, me);
        Long target = db.sql("select id from users where username = ?").param(username)
            .query(Long.class).optional()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!me.equals(target) && !me.equals(admin(group))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        db.sql("delete from group_messages where group_id = ? and recipient_id = ?").params(group, target).update();
        db.sql("delete from group_members where group_id = ? and user_id = ?").params(group, target).update();
        if (members(group).isEmpty()) {
            db.sql("delete from group_messages where group_id = ?").param(group).update();
            db.sql("delete from chat_groups where id = ?").param(group).update();
        } else if (target.equals(admin(group))) {
            db.sql("update chat_groups set admin_id = (select min(user_id) from group_members where group_id = ?) where id = ?")
                .params(group, group).update();
        }
    }

    private Long admin(Long group) {
        return db.sql("select admin_id from chat_groups where id = ?").param(group).query(Long.class).single();
    }
    private List<String> members(Long group) {
        return db.sql("select u.username from group_members m join users u on u.id = m.user_id where m.group_id = ?")
            .param(group).query(String.class).list();
    }

    private void requireMember(Long group, Long user) {
        Long found = db.sql("select count(*) from group_members where group_id = ? and user_id = ?")
            .params(group, user).query(Long.class).single();
        if (found == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    private Long userId(String header) {
        return sessions.findById(LoginController.hash(header.replace("Bearer ", "")))
            .filter(s -> s.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED))
            .userId;
    }
}