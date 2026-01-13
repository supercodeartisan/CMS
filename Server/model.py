import sys
from datetime import datetime, timezone
import hashlib
import random
import numpy as np
import argparse

sys.path.append('venv/Lib/site-packages')
import ntplib


def generate_substitution_index(machine_id, length=512):
    seed_hash = hashlib.sha256(machine_id.encode('utf-8')).digest()
    seed = int.from_bytes(seed_hash, 'big') % (2 ** 32)
    indices = list(range(length))
    rng = random.Random(seed)
    rng.shuffle(indices)
    return indices


def get_network_date():
    """Fetches UTC date (yyyymmdd) from NTP with local fallback."""
    try:
        client = ntplib.NTPClient()
        # Use a 2-second timeout so the script doesn't hang if offline
        response = client.request('pool.ntp.org', version=3, timeout=2)
        network_time = datetime.fromtimestamp(response.tx_time, timezone.utc)
        return network_time.strftime("%Y%m%d")
    except Exception:
        # Fallback to system clock if network fails
        return datetime.now(timezone.utc).strftime("%Y%m%d")


def enc_model(original_vector, machine_id):
    global_date = get_network_date()
    enc_key = global_date + machine_id + global_date
    sub_index = generate_substitution_index(enc_key, len(original_vector))

    vec = np.array(original_vector)
    shuffled_vector = vec[sub_index]
    return shuffled_vector.tolist()
def main():
    parser = argparse.ArgumentParser(description="Deterministic Vector Substitution Tool")
    parser.add_argument("--mode", choices=['enc', 'dec'], required=True, help="Mode: enc or dec")
    parser.add_argument("--id", type=str, required=True, help="The Machine ID string")
    parser.add_argument("--vector", type=float, nargs='+',
                        default=np.random.rand(512).tolist(),
                        help="The 512-dimensional vector. Defaults to random if not provided.")

    args = parser.parse_args()

    # --- Validation ---
    if len(args.vector) != 512:
        print(f"Error: Vector must be exactly 512 elements. Received: {len(args.vector)}")
        sys.exit(1)

    # --- Execution ---
    if args.mode == 'enc':
        result = enc_model(args.vector, args.id)
        print("--- Encoded Vector Result ---")
        print(result)

    elif args.mode == 'dec':
        result = dec_model(args.vector, args.id)
        print("--- Decoded Vector Result ---")
        print(result)


if __name__ == '__main__':
    main()