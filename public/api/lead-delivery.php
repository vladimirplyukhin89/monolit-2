<?php
declare(strict_types=1);

/**
 * Доставка письма с заявкой. Получатель берётся только из lead-site.json.
 */

function lead_encode_header_value(string $value): string
{
    return '=?UTF-8?B?' . base64_encode($value) . '?=';
}

function lead_build_message_headers(
    string $fromEmail,
    string $fromName,
    string $toEmail
): string {
    $from = lead_encode_header_value($fromName) . ' <' . $fromEmail . '>';

    return implode("\r\n", [
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
        'From: ' . $from,
        'To: ' . $toEmail,
        'X-Mailer: MONOLIT-lead',
    ]);
}

/**
 * @param array<string, mixed> $config
 */
function lead_smtp_send(
    array $config,
    string $toEmail,
    string $subject,
    string $body
): bool {
    $host = trim((string) ($config['smtp_host'] ?? ''));
    $port = (int) ($config['smtp_port'] ?? 465);
    $user = trim((string) ($config['smtp_user'] ?? ''));
    $password = (string) ($config['smtp_password'] ?? '');
    $fromEmail = trim((string) ($config['mail_from'] ?? ''));
    $fromName = trim((string) ($config['mail_from_name'] ?? 'МОНОЛИТ'));

    if ($host === '' || $user === '' || $password === '' || $fromEmail === '') {
        return false;
    }

    $remote = ($port === 465 ? 'ssl://' : '') . $host . ':' . $port;
    $socket = @stream_socket_client(
        $remote,
        $errno,
        $errstr,
        12,
        STREAM_CLIENT_CONNECT
    );

    if ($socket === false) {
        error_log('[lead] smtp connect failed');
        return false;
    }

    stream_set_timeout($socket, 12);

    $read = static function () use ($socket): string {
        $data = '';
        while (!feof($socket)) {
            $line = fgets($socket, 515);
            if ($line === false) {
                break;
            }
            $data .= $line;
            if (isset($line[3]) && $line[3] === ' ') {
                break;
            }
        }
        return $data;
    };

    $write = static function (string $command) use ($socket): void {
        fwrite($socket, $command . "\r\n");
    };

    $expect = static function (string $response, string $code): bool {
        return str_starts_with($response, $code);
    };

    try {
        if (!$expect($read(), '220')) {
            error_log('[lead] smtp greeting failed');
            return false;
        }

        $write('EHLO monolit-tyumen.ru');
        if (!$expect($read(), '250')) {
            error_log('[lead] smtp ehlo failed');
            return false;
        }

        if ($port !== 465) {
            $write('STARTTLS');
            if (!$expect($read(), '220')) {
                error_log('[lead] smtp starttls failed');
                return false;
            }
            if (!stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                error_log('[lead] smtp tls failed');
                return false;
            }
            $write('EHLO monolit-tyumen.ru');
            if (!$expect($read(), '250')) {
                error_log('[lead] smtp ehlo after tls failed');
                return false;
            }
        }

        $write('AUTH LOGIN');
        if (!$expect($read(), '334')) {
            error_log('[lead] smtp auth start failed');
            return false;
        }
        $write(base64_encode($user));
        if (!$expect($read(), '334')) {
            error_log('[lead] smtp auth user failed');
            return false;
        }
        $write(base64_encode($password));
        if (!$expect($read(), '235')) {
            error_log('[lead] smtp auth failed');
            return false;
        }

        $write('MAIL FROM:<' . $fromEmail . '>');
        if (!$expect($read(), '250')) {
            error_log('[lead] smtp mail from failed');
            return false;
        }

        $write('RCPT TO:<' . $toEmail . '>');
        $rcpt = $read();
        if (!$expect($rcpt, '250') && !$expect($rcpt, '251')) {
            error_log('[lead] smtp rcpt failed');
            return false;
        }

        $write('DATA');
        if (!$expect($read(), '354')) {
            error_log('[lead] smtp data failed');
            return false;
        }

        $headers = lead_build_message_headers($fromEmail, $fromName, $toEmail);
        $encodedSubject = lead_encode_header_value($subject);
        $payload = $headers . "\r\n" . 'Subject: ' . $encodedSubject . "\r\n\r\n" . $body;
        $payload = str_replace(["\r\n.", "\n."], ["\r\n..", "\n.."], $payload);
        $write($payload . "\r\n.");
        if (!$expect($read(), '250')) {
            error_log('[lead] smtp payload rejected');
            return false;
        }

        $write('QUIT');
        $read();
        return true;
    } finally {
        fclose($socket);
    }
}

/**
 * @param array<string, mixed> $config
 */
function lead_mail_send(
    array $config,
    string $toEmail,
    string $subject,
    string $body
): bool {
    $fromEmail = trim((string) ($config['mail_from'] ?? ''));
    $fromName = trim((string) ($config['mail_from_name'] ?? 'МОНОЛИТ'));

    if ($fromEmail === '' || $toEmail === '') {
        error_log('[lead] mail config incomplete');
        return false;
    }

    $smtpHost = trim((string) ($config['smtp_host'] ?? ''));
    $smtpPassword = (string) ($config['smtp_password'] ?? '');
    if ($smtpHost !== '' && $smtpPassword !== '') {
        return lead_smtp_send($config, $toEmail, $subject, $body);
    }

    $headers = lead_build_message_headers($fromEmail, $fromName, $toEmail);
    $encodedSubject = lead_encode_header_value($subject);

    $sent = @mail($toEmail, $encodedSubject, $body, $headers);
    if (!$sent) {
        error_log('[lead] mail() rejected message');
    }

    return $sent;
}
