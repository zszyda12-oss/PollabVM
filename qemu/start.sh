#!/bin/bash
set -euo pipefail

IMAGE="${QEMU_IMAGE:-/app/images/disk.qcow2}"
MEMORY="${QEMU_MEMORY:-2048}"
CPUS="${QEMU_CPUS:-2}"

if [[ ! -f "$IMAGE" ]]; then
  echo "Brak obrazu: $IMAGE"
  echo "Umieść dysk w volume pollabvm-images pod nazwą disk.qcow2"
  exit 1
fi

exec qemu-system-x86_64 \
  -name PollabVM \
  -machine accel=kvm:tcg \
  -m "$MEMORY" \
  -smp "$CPUS" \
  -drive "file=$IMAGE,format=qcow2,if=virtio" \
  -boot c \
  -display none \
  -vnc 0.0.0.0:0 \
  -netdev user,id=net0 \
  -device virtio-net-pci,netdev=net0 \
  -rtc base=utc \
  -no-reboot
