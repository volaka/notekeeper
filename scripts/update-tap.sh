#!/bin/sh
# Writes Formula/notekeeper.rb in the Homebrew tap for a published release.
#
#   scripts/update-tap.sh 0.1.0 [path/to/homebrew-tap]
#
# Run it after the "Release" workflow has finished, then review, commit and push the tap.
set -eu

version=${1:?usage: update-tap.sh <version> [tap directory]}
version=${version#v}
tap=${2:-"$(dirname "$0")/../../homebrew-tap"}
[ -d "$tap/Formula" ] || { echo "No Formula directory in $tap" >&2; exit 1; }

zip="Notekeeper-$version-macos-universal.zip"
base=${BASE_URL:-"https://github.com/volaka/notekeeper/releases/download/v$version"}
sha=$(curl -fsSL "$base/$zip.sha256" | cut -d' ' -f1)
case $sha in
  *[!0-9a-f]* | "") echo "Could not read the checksum of $zip" >&2; exit 1 ;;
esac

cat > "$tap/Formula/notekeeper.rb" <<EOF
class Notekeeper < Formula
  desc "Desktop markdown note-taking app that keeps notes as plain files"
  homepage "https://volaka.github.io/notekeeper/"
  url "$base/$zip"
  sha256 "$sha"
  license "MIT"

  depends_on :macos

  def install
    prefix.install "Notekeeper.app"
    (bin/"notekeeper").write <<~SH
      #!/bin/sh
      exec open "#{opt_prefix}/Notekeeper.app"
    SH
  end

  def caveats
    <<~EOS
      Start the app with:
        notekeeper

      To also have it in Applications (remove any copy you put there by hand first):
        ln -s #{opt_prefix}/Notekeeper.app /Applications/Notekeeper.app
    EOS
  end

  test do
    assert_path_exists prefix/"Notekeeper.app/Contents/MacOS/notekeeper"
  end
end
EOF
echo "Wrote $tap/Formula/notekeeper.rb for $version"
